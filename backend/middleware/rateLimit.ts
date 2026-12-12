import { rateLimit } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { env } from '../config/env.ts';

function buildRateLimitHandler(scopeName: string, windowMs: number, max: number) {
  return (_req: Request, res: Response) => {
    res.status(429).json({
      success: false,
      code: 'RATE_LIMIT_EXCEEDED',
      scope: scopeName,
      limit: max,
      windowSeconds: Math.ceil(windowMs / 1000),
      message: `Rate limit exceeded for ${scopeName}. Maximum ${max} requests per ${Math.ceil(windowMs / 1000)}s.`,
    });
  };
}

export const generalLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: buildRateLimitHandler('API', env.rateLimitWindowMs, env.rateLimitMax),
});

export const aiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.aiRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: buildRateLimitHandler('AI & RAG', env.rateLimitWindowMs, env.aiRateLimitMax),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: env.authRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: buildRateLimitHandler('Authentication', 15 * 60_000, env.authRateLimitMax),
});

export const uploadLimiter = rateLimit({
  windowMs: 5 * 60_000,
  max: env.uploadRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: buildRateLimitHandler('File Upload', 5 * 60_000, env.uploadRateLimitMax),
});

export function getRateLimitSummary() {
  return {
    general: { max: env.rateLimitMax, windowSeconds: Math.ceil(env.rateLimitWindowMs / 1000) },
    ai: { max: env.aiRateLimitMax, windowSeconds: Math.ceil(env.rateLimitWindowMs / 1000) },
    auth: { max: env.authRateLimitMax, windowSeconds: 900 },
    upload: { max: env.uploadRateLimitMax, windowSeconds: 300 },
  };
}
