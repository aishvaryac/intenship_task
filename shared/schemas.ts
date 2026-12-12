import { z } from 'zod';

export type UserRole = 'admin' | 'member';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export function sanitizeText(value: string): string {
  return value
    .replace(/\0/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
}

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name must be 60 characters or less')
    .transform(sanitizeText),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(120, 'Email is too long')
    .transform((v) => v.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password must be 100 characters or less')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  role: z.enum(['admin', 'member']).optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required'),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Task title must be at least 3 characters')
    .max(120, 'Task title must be 120 characters or less')
    .transform(sanitizeText),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(2000, 'Description must be 2000 characters or less')
    .transform(sanitizeText),
  status: z.enum(['todo', 'in_progress', 'review', 'done']).default('todo'),
  priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  category: z
    .string()
    .trim()
    .min(2, 'Category is required')
    .max(40, 'Category too long')
    .default('Engineering')
    .transform(sanitizeText),
  dueDate: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v ? sanitizeText(v) : undefined)),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  aiSummary: z.string().max(2000).optional(),
});

export const aiAskSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(2, 'Prompt must be at least 2 characters')
    .max(2000, 'Prompt must be 2000 characters or less')
    .transform(sanitizeText),
  contextTaskId: z.string().trim().max(80).optional(),
});

export const aiSummarizeSchema = z.object({
  taskId: z.string().trim().min(1, 'Task ID is required').max(80),
});

export const ragAskSchema = z.object({
  documentId: z.string().trim().min(1, 'Document ID is required').max(80),
  question: z
    .string()
    .trim()
    .min(3, 'Question must be at least 3 characters')
    .max(1000, 'Question must be 1000 characters or less')
    .transform(sanitizeText),
});

export const externalFetchSchema = z.object({
  url: z
    .string()
    .trim()
    .url('Provide a valid HTTPS URL')
    .max(500),
});

export interface AttachmentRecord {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storage: 'cloudinary' | 'local';
  uploadedAt: string;
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  dueDate?: string;
  aiSummary?: string;
  attachments: AttachmentRecord[];
  ownerId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string;
  createdAt: string;
}

export interface PdfDocumentDTO {
  id: string;
  title: string;
  filename: string;
  sizeBytes: number;
  chunkCount: number;
  embeddingMode: 'openai' | 'lexical';
  ownerId: string;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  level: 'info' | 'warn' | 'error';
  action: string;
  actorId: string;
  actorEmail: string;
  actorRole: string;
  target: string;
  ip: string;
  timestamp: string;
}

export type DirectMessageStatus = 'sent' | 'delivered' | 'read';

export interface DirectMessageReplyRef {
  id: string;
  senderName: string;
  text: string;
}

export interface DirectMessageDTO {
  id: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
  attachment?: AttachmentRecord;
  replyTo?: DirectMessageReplyRef;
  status: DirectMessageStatus;
  createdAt: string;
}

export interface ChatContactDTO {
  id: string;
  name: string;
  role: UserRole;
  avatarUrl: string;
  online: boolean;
  unreadCount: number;
  lastMessage?: {
    text: string;
    createdAt: string;
    senderId: string;
    status: DirectMessageStatus;
  };
}

export const attachmentSchema = z.object({
  id: z.string().min(1).max(200),
  filename: z.string().min(1).max(200).transform(sanitizeText),
  mimeType: z.string().min(1).max(100),
  sizeBytes: z.number().nonnegative().max(5 * 1024 * 1024),
  url: z.string().min(1).max(1000),
  storage: z.enum(['cloudinary', 'local']),
  uploadedAt: z.string().min(1).max(80),
});

export const sendDirectMessageSchema = z
  .object({
    text: z
      .string()
      .max(2000, 'Message must be 2000 characters or less')
      .optional()
      .default('')
      .transform(sanitizeText),
    attachment: attachmentSchema.optional(),
    replyTo: z
      .object({
        id: z.string().min(1).max(120),
        senderName: z.string().min(1).max(80).transform(sanitizeText),
        text: z.string().max(240).transform(sanitizeText),
      })
      .optional(),
  })
  .refine((val) => val.text.length > 0 || Boolean(val.attachment), {
    message: 'Enter a message or attach a file before sending',
  });

