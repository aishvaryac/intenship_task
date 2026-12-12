import mongoose, { Schema, type Document } from 'mongoose';
import type {
  AttachmentRecord,
  DirectMessageReplyRef,
  DirectMessageStatus,
  TaskPriority,
  TaskStatus,
  UserRole,
} from '../../shared/schemas.ts';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl: string;
  createdAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'member'], default: 'member' },
    avatarUrl: {
      type: String,
      default: '/src/assets/images/avatar_member_dev_1797067234104.jpg',
    },
  },
  { timestamps: true }
);

export interface ITask extends Document {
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
  createdAt: Date;
  updatedAt: Date;
}

const attachmentSchema = new Schema<AttachmentRecord>(
  {
    id: { type: String, required: true },
    filename: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    url: { type: String, required: true },
    storage: { type: String, enum: ['cloudinary', 'local'], required: true },
    uploadedAt: { type: String, required: true },
  },
  { _id: false }
);

const taskSchema = new Schema<ITask>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    status: { type: String, enum: ['todo', 'in_progress', 'review', 'done'], default: 'todo' },
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    category: { type: String, default: 'Engineering', trim: true },
    dueDate: { type: String },
    aiSummary: { type: String },
    attachments: { type: [attachmentSchema], default: [] },
    ownerId: { type: String, required: true, index: true },
    ownerName: { type: String, required: true },
  },
  { timestamps: true }
);

export interface IPdfDocument extends Document {
  title: string;
  filename: string;
  sizeBytes: number;
  chunkCount: number;
  embeddingMode: 'openai' | 'lexical';
  ownerId: string;
  createdAt: Date;
}

const pdfDocumentSchema = new Schema<IPdfDocument>(
  {
    title: { type: String, required: true },
    filename: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    chunkCount: { type: Number, required: true },
    embeddingMode: { type: String, enum: ['openai', 'lexical'], required: true },
    ownerId: { type: String, required: true, index: true },
  },
  { timestamps: true }
);

export interface IPdfChunk extends Document {
  documentId: string;
  ownerId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
}

const pdfChunkSchema = new Schema<IPdfChunk>(
  {
    documentId: { type: String, required: true, index: true },
    ownerId: { type: String, required: true, index: true },
    chunkIndex: { type: Number, required: true },
    content: { type: String, required: true },
    embedding: { type: [Number], default: [] },
  },
  { timestamps: true, collection: 'pdf_chunks' }
);

export interface IDirectMessage extends Document {
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
  attachment?: AttachmentRecord;
  replyTo?: DirectMessageReplyRef;
  status: DirectMessageStatus;
  createdAt: Date;
}

const replyRefSchema = new Schema<DirectMessageReplyRef>(
  {
    id: { type: String, required: true },
    senderName: { type: String, required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

const directMessageSchema = new Schema<IDirectMessage>(
  {
    senderId: { type: String, required: true, index: true },
    senderName: { type: String, required: true },
    recipientId: { type: String, required: true, index: true },
    text: { type: String, default: '' },
    attachment: { type: attachmentSchema, required: false },
    replyTo: { type: replyRefSchema, required: false },
    status: { type: String, enum: ['sent', 'delivered', 'read'], default: 'sent' },
  },
  { timestamps: true, collection: 'direct_messages' }
);

directMessageSchema.index({ senderId: 1, recipientId: 1, createdAt: 1 });

export const UserModel =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);
export const TaskModel =
  mongoose.models.Task || mongoose.model<ITask>('Task', taskSchema);
export const PdfDocumentModel =
  mongoose.models.PdfDocument || mongoose.model<IPdfDocument>('PdfDocument', pdfDocumentSchema);
export const PdfChunkModel =
  mongoose.models.PdfChunk || mongoose.model<IPdfChunk>('PdfChunk', pdfChunkSchema);
export const DirectMessageModel =
  mongoose.models.DirectMessage ||
  mongoose.model<IDirectMessage>('DirectMessage', directMessageSchema);
