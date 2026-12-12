import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { getMongoHealth } from './config/db.ts';
import { env, hasCloudinaryConfig } from './config/env.ts';
import { getRecentAuditLogs, logger } from './config/logger.ts';
import { requireAuth, type AuthenticatedRequest } from './middleware/auth.ts';
import { generalLimiter, getRateLimitSummary } from './middleware/rateLimit.ts';
import {
  buildCorsMiddleware,
  helmetMiddleware,
  sanitizeRequestMiddleware,
} from './middleware/security.ts';
import { aiRouter, proxyRouter, ragRouter } from './routes/aiAndRagRoutes.ts';
import { authRouter } from './routes/authRoutes.ts';
import { chatRouter } from './routes/chatRoutes.ts';
import { taskRouter } from './routes/taskRoutes.ts';
import { getWorkspaceEvents, userCanAccessChatAttachment } from './services/store.ts';
import { getLocalUpload } from './services/uploadService.ts';

export function createExpressApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmetMiddleware);
  app.use(buildCorsMiddleware());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(sanitizeRequestMiddleware);

  // Apply general rate limiter across API, auth, task, and AI routes
  app.use(['/api', '/auth', '/tasks', '/ai'], generalLimiter);

  // Health & security posture endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    const mongo = getMongoHealth();
    res.json({
      success: true,
      server: 'running',
      mongodb: mongo.status,
      mongodbDetail: mongo.detail,
      cloudinaryConfigured: hasCloudinaryConfig(),
      aiProviders: {
        openrouter: Boolean(process.env.OPENROUTER_API_KEY || env.openrouterApiKey),
        openai: Boolean(process.env.OPENAI_API_KEY || env.openaiApiKey),
      },
      rateLimits: getRateLimitSummary(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/rate-limits', (_req: Request, res: Response) => {
    res.json({
      success: true,
      policies: getRateLimitSummary(),
    });
  });

  // Primary routes
  app.use('/auth', authRouter);
  app.use('/api/auth', authRouter);

  app.use('/tasks', taskRouter);
  app.use('/api/tasks', taskRouter);

  app.use('/ai', aiRouter);
  app.use('/api/ai', aiRouter);

  app.use('/api/rag', ragRouter);
  app.use('/api/proxy', proxyRouter);
  app.use('/api/chat', chatRouter);

  // Protected local upload retrieval (owner, admin, or DM chat recipient)
  app.get('/api/uploads/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const item = getLocalUpload(req.params.id);
    if (!item) {
      res.status(404).json({ success: false, message: 'Attachment not found' });
      return;
    }
    const isOwnerOrAdmin = item.ownerId === req.user?.id || req.user?.role === 'admin';
    const isChatParticipant =
      !isOwnerOrAdmin && req.user
        ? await userCanAccessChatAttachment(`/api/uploads/${req.params.id}`, req.user.id)
        : false;

    if (!isOwnerOrAdmin && !isChatParticipant) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    res.setHeader('Content-Type', item.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `inline; filename="${item.filename}"`);
    res.send(item.buffer);
  });

  app.get('/api/audit', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const logs = getRecentAuditLogs(80);
    const filtered =
      req.user?.role === 'admin'
        ? logs
        : logs.filter((entry) => entry.actorId === req.user?.id || entry.actorId === 'guest');
    res.json({ success: true, logs: filtered });
  });

  app.get('/api/events', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ success: true, events: getWorkspaceEvents(40) });
  });

  // API 404 handler
  app.use('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      message: 'API route not found',
      requestedUrl: req.originalUrl,
    });
  });

  // Global error middleware
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error(`Unhandled error: ${err.message}`);
    res.status(500).json({
      success: false,
      message: env.nodeEnv === 'production' ? 'Internal server error' : err.message,
    });
  });

  return app;
}
