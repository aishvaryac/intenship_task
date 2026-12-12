import { Router, type Response } from 'express';
import { createTaskSchema, updateTaskSchema } from '../../shared/schemas.ts';
import { recordAudit } from '../config/logger.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { uploadLimiter } from '../middleware/rateLimit.ts';
import {
  addAttachmentToTask,
  createTask,
  deleteTask,
  getTaskById,
  listTasksForUser,
  updateTask,
} from '../services/store.ts';
import { storeTaskAttachment, uploadMiddleware } from '../services/uploadService.ts';
import { broadcastWorkspaceEvent } from '../sockets/socketHandler.ts';

export const taskRouter = Router();

taskRouter.use(requireAuth);

taskRouter.post('/create', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const parsed = createTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid task payload',
    });
    return;
  }

  const task = await createTask({
    title: parsed.data.title,
    description: parsed.data.description,
    status: parsed.data.status,
    priority: parsed.data.priority,
    category: parsed.data.category,
    dueDate: parsed.data.dueDate,
    ownerId: user.id,
    ownerName: user.name,
  });

  recordAudit({
    action: 'TASK_CREATE',
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    target: `task:${task.id}`,
    ip: req.ip,
    message: `Created task "${task.title}"`,
  });

  broadcastWorkspaceEvent({
    type: 'task:created',
    actorName: user.name,
    actorRole: user.role,
    summary: `Created task "${task.title}" (${task.priority})`,
  });

  res.status(201).json({ success: true, task });
});

taskRouter.get('/getTask', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const scopeAll = req.query.scope === 'all' && user.role === 'admin';
  const tasks = await listTasksForUser(user, scopeAll);
  res.json({ success: true, tasks });
});

taskRouter.get('/getTask/:id', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const task = await getTaskById(req.params.id, user);
  if (!task) {
    res.status(404).json({ success: false, message: 'Task not found' });
    return;
  }
  res.json({ success: true, task });
});

taskRouter.put('/update/:id', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const parsed = updateTaskSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid task update payload',
    });
    return;
  }

  const updated = await updateTask(req.params.id, user, parsed.data);
  if (!updated) {
    res.status(404).json({ success: false, message: 'Task not found or access denied' });
    return;
  }

  recordAudit({
    action: 'TASK_UPDATE',
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    target: `task:${updated.id}`,
    ip: req.ip,
    message: `Updated task "${updated.title}" -> ${updated.status}`,
  });

  broadcastWorkspaceEvent({
    type: 'task:updated',
    actorName: user.name,
    actorRole: user.role,
    summary: `Updated "${updated.title}" to ${updated.status.replace('_', ' ')}`,
  });

  res.json({ success: true, task: updated });
});

taskRouter.delete('/delete/:id', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const existing = await getTaskById(req.params.id, user);
  if (!existing) {
    res.status(404).json({ success: false, message: 'Task not found or access denied' });
    return;
  }

  const deleted = await deleteTask(req.params.id, user);
  if (!deleted) {
    res.status(404).json({ success: false, message: 'Task not found' });
    return;
  }

  recordAudit({
    action: 'TASK_DELETE',
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    target: `task:${req.params.id}`,
    ip: req.ip,
    message: `Deleted task "${existing.title}"`,
  });

  broadcastWorkspaceEvent({
    type: 'task:deleted',
    actorName: user.name,
    actorRole: user.role,
    summary: `Deleted task "${existing.title}"`,
  });

  res.json({ success: true, message: 'Task deleted' });
});

taskRouter.post(
  '/:id/upload',
  uploadLimiter,
  (req: AuthenticatedRequest, res: Response, next) => {
    uploadMiddleware.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({
          success: false,
          message: err instanceof Error ? err.message : 'File upload rejected',
        });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const existing = await getTaskById(req.params.id, user);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Task not found or access denied' });
      return;
    }

    if (!req.file) {
      res.status(400).json({ success: false, message: 'No file provided' });
      return;
    }

    try {
      const attachment = await storeTaskAttachment(req.file, user.id);
      const updated = await addAttachmentToTask(req.params.id, user, attachment);

      recordAudit({
        action: 'TASK_UPLOAD',
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        target: `task:${req.params.id}`,
        ip: req.ip,
        message: `Uploaded ${attachment.filename} (${attachment.storage})`,
      });

      broadcastWorkspaceEvent({
        type: 'task:updated',
        actorName: user.name,
        actorRole: user.role,
        summary: `Attached ${attachment.filename} to "${existing.title}"`,
      });

      res.status(201).json({ success: true, attachment, task: updated });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Upload processing failed',
      });
    }
  }
);

taskRouter.post('/seed-curriculum', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const starterTasks = [
    {
      title: 'Harden Helmet & Strict CORS Headers',
      description: 'Verify Content-Security-Policy, X-Content-Type-Options, and origin allowlist on Express API.',
      status: 'done' as const,
      priority: 'high' as const,
      category: 'Backend Security',
      dueDate: '2026-12-14',
    },
    {
      title: 'Audit Mongoose NoSQL Sanitization & Indexes',
      description: 'Ensure sanitizeFilter is enabled and all user queries strip $ operators and prototype keys.',
      status: 'in_progress' as const,
      priority: 'critical' as const,
      category: 'Database',
      dueDate: '2026-12-15',
    },
    {
      title: 'Configure Cloudinary 5MB Upload Pipeline',
      description: 'Validate Multer file limits, PNG/JPEG/PDF magic bytes, and HTTPS secure URL persistence.',
      status: 'review' as const,
      priority: 'medium' as const,
      category: 'Storage',
      dueDate: '2026-12-16',
    },
    {
      title: 'Benchmark OpenAI Embeddings RAG Retrieval',
      description: 'Test tenant-scoped vector filtering across ownerId and documentId in pdf_chunks.',
      status: 'todo' as const,
      priority: 'high' as const,
      category: 'AI & RAG',
      dueDate: '2026-12-18',
    },
  ];

  const created = [];
  for (const item of starterTasks) {
    created.push(
      await createTask({
        ...item,
        ownerId: user.id,
        ownerName: user.name,
      })
    );
  }

  recordAudit({
    action: 'TASK_SEED_STARTER',
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    target: 'tasks',
    ip: req.ip,
    message: `Seeded ${created.length} engineering sprint tasks`,
  });

  res.status(201).json({ success: true, tasks: created });
});
