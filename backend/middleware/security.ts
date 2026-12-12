import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import net from 'net';
import { getAllowedOrigins } from '../config/env.ts';

export const helmetMiddleware = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  frameguard: false,
});

export function buildCorsMiddleware() {
  const allowed = getAllowedOrigins();
  return cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.replace(/\/$/, '');
      if (
        allowed.includes(normalized) ||
        normalized.endsWith('.run.app') ||
        normalized.endsWith('.vercel.app')
      ) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} blocked by CORS policy`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });
}

function stripDangerousKeys(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map(stripDangerousKeys);
  }
  if (input && typeof input === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
      if (
        key.startsWith('$') ||
        key.includes('.') ||
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue;
      }
      clean[key] = stripDangerousKeys(val);
    }
    return clean;
  }
  return input;
}

export function sanitizeRequestMiddleware(req: Request, _res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object') {
    req.body = stripDangerousKeys(req.body);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = stripDangerousKeys(req.params) as Record<string, string>;
  }
  next();
}

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'api.github.com',
  'jsonplaceholder.typicode.com',
  'httpbin.org',
]);

function isPrivateOrLoopbackIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 127) return true;
    if (parts[0] === 10) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 0) return true;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
      return true;
    }
  }
  return false;
}

export function assertSafeExternalUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Only HTTPS protocol is permitted for external API requests');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    isPrivateOrLoopbackIp(hostname)
  ) {
    throw new Error('Blocked private, loopback, or metadata host');
  }
  if (!ALLOWED_EXTERNAL_HOSTS.has(hostname)) {
    throw new Error(
      `Host "${hostname}" is not on the approved allowlist (${Array.from(ALLOWED_EXTERNAL_HOSTS).join(', ')})`
    );
  }
  return parsed;
}

export function getApprovedExternalHosts(): string[] {
  return Array.from(ALLOWED_EXTERNAL_HOSTS);
}
