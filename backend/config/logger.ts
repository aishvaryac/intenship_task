import crypto from 'crypto';
import winston from 'winston';
import type { AuditLogDTO } from '../../shared/schemas.ts';

const MAX_AUDIT_BUFFER = 200;
const auditRingBuffer: AuditLogDTO[] = [];

export const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: false }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ level, message, timestamp, action, actorEmail }) => {
          const meta = action ? ` [${action}]${actorEmail ? ` (${actorEmail})` : ''}` : '';
          return `${timestamp} ${level}:${meta} ${message}`;
        })
      ),
    }),
  ],
});

export interface AuditInput {
  level?: 'info' | 'warn' | 'error';
  action: string;
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  target?: string;
  ip?: string;
  message: string;
}

export function recordAudit(input: AuditInput): AuditLogDTO {
  const entry: AuditLogDTO = {
    id: crypto.randomUUID(),
    level: input.level || 'info',
    action: input.action,
    actorId: input.actorId || 'anonymous',
    actorEmail: input.actorEmail || 'anonymous',
    actorRole: input.actorRole || 'guest',
    target: input.target || '-',
    ip: input.ip || 'unknown',
    timestamp: new Date().toISOString(),
  };

  auditRingBuffer.unshift(entry);
  if (auditRingBuffer.length > MAX_AUDIT_BUFFER) {
    auditRingBuffer.length = MAX_AUDIT_BUFFER;
  }

  logger.log({
    level: entry.level,
    message: input.message,
    action: entry.action,
    actorEmail: entry.actorEmail,
    target: entry.target,
  });

  return entry;
}

export function getRecentAuditLogs(limit = 50): AuditLogDTO[] {
  return auditRingBuffer.slice(0, Math.min(limit, MAX_AUDIT_BUFFER));
}
