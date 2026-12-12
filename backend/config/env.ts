import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

const runtimeJwtFallback = crypto.randomBytes(32).toString('hex');

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePositiveInt(process.env.PORT, 3000),
  appUrl: process.env.APP_URL || '',
  clientUrl: process.env.CLIENT_URL || '',
  mongoUrl: process.env.MONGO_URL || '',
  jwtSecret:
    process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
      ? process.env.JWT_SECRET.trim()
      : runtimeJwtFallback,
  jwtConfigured: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
  openrouterModel: process.env.OPENROUTER_MODEL || 'openrouter/free',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  openaiEmbeddingDimensions: parsePositiveInt(process.env.OPENAI_EMBEDDING_DIMENSIONS, 1536),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 60),
  aiRateLimitMax: parsePositiveInt(process.env.AI_RATE_LIMIT_MAX, 10),
  authRateLimitMax: parsePositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 20),
  uploadRateLimitMax: parsePositiveInt(process.env.UPLOAD_RATE_LIMIT_MAX, 15),
};

export function hasCloudinaryConfig(): boolean {
  return Boolean(
    env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret
  );
}

export function getAllowedOrigins(): string[] {
  const defaults = [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
  ];
  const fromClient = env.clientUrl
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const fromApp = env.appUrl ? [env.appUrl.trim().replace(/\/$/, '')] : [];
  return Array.from(new Set([...defaults, ...fromClient, ...fromApp]));
}
