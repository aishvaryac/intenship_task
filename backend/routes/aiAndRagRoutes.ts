import { Router, type Response } from 'express';
import {
  aiAskSchema,
  aiSummarizeSchema,
  externalFetchSchema,
  ragAskSchema,
  sanitizeText,
} from '../../shared/schemas.ts';
import { recordAudit } from '../config/logger.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { aiLimiter, uploadLimiter } from '../middleware/rateLimit.ts';
import { assertSafeExternalUrl, getApprovedExternalHosts } from '../middleware/security.ts';
import { generateAiCompletion, summarizeTaskWithAi } from '../services/aiService.ts';
import { answerPdfQuestion, ingestPdfDocument } from '../services/ragService.ts';
import {
  deletePdfDocumentForOwner,
  getTaskById,
  listPdfDocumentsForUser,
  updateTask,
} from '../services/store.ts';
import { uploadMiddleware, verifyMagicBytes } from '../services/uploadService.ts';
import { broadcastWorkspaceEvent } from '../sockets/socketHandler.ts';

export const aiRouter = Router();
export const ragRouter = Router();
export const proxyRouter = Router();

aiRouter.post('/ask', aiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = aiAskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid AI prompt',
    });
    return;
  }

  const systemPrompt =
    'You are PulseWorks AI Assistant, a senior full-stack and application security engineer. Give clear, concise, practical guidance without raw HTML or unsafe scripts.';

  const result = await generateAiCompletion(systemPrompt, parsed.data.prompt);

  recordAudit({
    action: 'AI_ASK',
    actorId: req.user?.id || 'guest',
    actorEmail: req.user?.email || 'guest',
    actorRole: req.user?.role || 'guest',
    target: `provider:${result.provider}`,
    ip: req.ip,
    message: `Processed AI Ask query (${result.model})`,
  });

  res.json({
    success: true,
    answer: result.answer,
    provider: result.provider,
    model: result.model,
  });
});

aiRouter.post(
  '/summarize',
  requireAuth,
  aiLimiter,
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const parsed = aiSummarizeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid summarize request',
      });
      return;
    }

    const task = await getTaskById(parsed.data.taskId, user);
    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found or access denied' });
      return;
    }

    const result = await summarizeTaskWithAi(task);
    const updatedTask = await updateTask(task.id, user, { aiSummary: result.answer });

    recordAudit({
      action: 'AI_TASK_SUMMARIZE',
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      target: `task:${task.id}`,
      ip: req.ip,
      message: `Generated AI summary for "${task.title}"`,
    });

    broadcastWorkspaceEvent({
      type: 'task:updated',
      actorName: user.name,
      actorRole: user.role,
      summary: `AI summarized "${task.title}"`,
    });

    res.json({
      success: true,
      summary: result.answer,
      provider: result.provider,
      model: result.model,
      task: updatedTask,
    });
  }
);

ragRouter.use(requireAuth);

ragRouter.get('/documents', async (req: AuthenticatedRequest, res: Response) => {
  const docs = await listPdfDocumentsForUser(req.user!.id);
  res.json({ success: true, documents: docs });
});

ragRouter.post(
  '/upload',
  uploadLimiter,
  (req: AuthenticatedRequest, res: Response, next) => {
    uploadMiddleware.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({
          success: false,
          message: err instanceof Error ? err.message : 'PDF upload rejected',
        });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No PDF file uploaded' });
      return;
    }
    if (
      req.file.mimetype !== 'application/pdf' ||
      !verifyMagicBytes(req.file.buffer, 'application/pdf')
    ) {
      res.status(400).json({
        success: false,
        message: 'Only valid PDF documents (%PDF signature) are accepted for RAG indexing',
      });
      return;
    }

    const titleRaw = typeof req.body?.title === 'string' ? req.body.title : req.file.originalname;
    const title = sanitizeText(titleRaw).slice(0, 120) || req.file.originalname;

    try {
      const document = await ingestPdfDocument({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        sizeBytes: req.file.size,
        title,
        ownerId: user.id,
      });

      recordAudit({
        action: 'RAG_PDF_INGEST',
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        target: `doc:${document.id}`,
        ip: req.ip,
        message: `Indexed PDF "${document.title}" (${document.chunkCount} chunks, ${document.embeddingMode})`,
      });

      res.status(201).json({ success: true, document });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'PDF indexing failed',
      });
    }
  }
);

ragRouter.post('/ask', aiLimiter, async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const parsed = ragAskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid RAG question',
    });
    return;
  }

  try {
    const result = await answerPdfQuestion({
      documentId: parsed.data.documentId,
      ownerId: user.id,
      question: parsed.data.question,
    });

    recordAudit({
      action: 'RAG_PDF_QUERY',
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      target: `doc:${parsed.data.documentId}`,
      ip: req.ip,
      message: `Queried tenant PDF via ${result.retrievalMode}`,
    });

    res.json({ success: true, ...result });
  } catch (err) {
    res.status(404).json({
      success: false,
      message: err instanceof Error ? err.message : 'Unable to query document',
    });
  }
});

ragRouter.delete('/documents/:id', async (req: AuthenticatedRequest, res: Response) => {
  const deleted = await deletePdfDocumentForOwner(req.params.id, req.user!.id);
  if (!deleted) {
    res.status(404).json({ success: false, message: 'Document not found' });
    return;
  }
  res.json({ success: true, message: 'Document removed' });
});

proxyRouter.get('/hosts', requireAuth, (_req, res: Response) => {
  res.json({ success: true, allowedHosts: getApprovedExternalHosts() });
});

proxyRouter.post('/fetch', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const parsed = externalFetchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid external URL',
    });
    return;
  }

  try {
    const safeUrl = assertSafeExternalUrl(parsed.data.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    const upstream = await fetch(safeUrl.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'PulseWorks-AI-Proxy/1.0' },
      signal: controller.signal,
    });
    clearTimeout(timer);

    const text = await upstream.text();
    let preview: unknown = text.slice(0, 1800);
    try {
      preview = JSON.parse(text);
    } catch {
      // keep truncated text
    }

    recordAudit({
      action: 'SSRF_SAFE_PROXY_FETCH',
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      target: safeUrl.hostname,
      ip: req.ip,
      message: `Fetched allowlisted URL ${safeUrl.hostname} (HTTP ${upstream.status})`,
    });

    res.json({
      success: true,
      status: upstream.status,
      hostname: safeUrl.hostname,
      data: preview,
    });
  } catch (err) {
    recordAudit({
      level: 'warn',
      action: 'SSRF_BLOCKED_OR_FAILED',
      actorId: req.user?.id,
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      target: parsed.data.url,
      ip: req.ip,
      message: err instanceof Error ? err.message : 'External request blocked',
    });

    res.status(403).json({
      success: false,
      message: err instanceof Error ? err.message : 'External request rejected by SSRF policy',
    });
  }
});
