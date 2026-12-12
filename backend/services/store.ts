import crypto from 'crypto';
import type {
  AttachmentRecord,
  ChatContactDTO,
  DirectMessageDTO,
  DirectMessageReplyRef,
  DirectMessageStatus,
  PdfDocumentDTO,
  TaskDTO,
  TaskPriority,
  TaskStatus,
  UserDTO,
  UserRole,
} from '../../shared/schemas.ts';
import { isMongoConnected } from '../config/db.ts';
import {
  DirectMessageModel,
  PdfChunkModel,
  PdfDocumentModel,
  TaskModel,
  UserModel,
} from '../models/index.ts';

export interface StoredUser extends UserDTO {
  passwordHash: string;
}

export interface StoredChunk {
  id: string;
  documentId: string;
  ownerId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
}

export interface WorkspaceEventDTO {
  id: string;
  type: 'task:created' | 'task:updated' | 'task:deleted' | 'chat:message' | 'system:info';
  actorName: string;
  actorRole: string;
  summary: string;
  timestamp: string;
}

const memUsers = new Map<string, StoredUser>();
const memTasks = new Map<string, TaskDTO>();
const memDocs = new Map<string, PdfDocumentDTO>();
const memChunks = new Map<string, StoredChunk[]>();
const memDirectMessages: DirectMessageDTO[] = [];
const memEvents: WorkspaceEventDTO[] = [];

export function addWorkspaceEvent(
  event: Omit<WorkspaceEventDTO, 'id' | 'timestamp'>
): WorkspaceEventDTO {
  const full: WorkspaceEventDTO = {
    ...event,
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
  };
  memEvents.unshift(full);
  if (memEvents.length > 80) {
    memEvents.length = 80;
  }
  return full;
}

export function getWorkspaceEvents(limit = 40): WorkspaceEventDTO[] {
  return memEvents.slice(0, limit);
}

function toUserDTO(u: StoredUser): UserDTO {
  const { passwordHash: _ignored, ...rest } = u;
  return rest;
}

export async function countUsers(): Promise<number> {
  if (isMongoConnected()) {
    return UserModel.countDocuments();
  }
  return memUsers.size;
}

export async function hasAdminUser(): Promise<boolean> {
  if (isMongoConnected()) {
    const count = await UserModel.countDocuments({ role: 'admin' });
    return count > 0;
  }
  for (const u of memUsers.values()) {
    if (u.role === 'admin') return true;
  }
  return false;
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  const normalized = email.toLowerCase().trim();
  if (isMongoConnected()) {
    const doc = await UserModel.findOne({ email: normalized }).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      role: doc.role as UserRole,
      avatarUrl: doc.avatarUrl,
      passwordHash: doc.passwordHash,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }
  for (const u of memUsers.values()) {
    if (u.email === normalized) return u;
  }
  return null;
}

export async function findUserById(id: string): Promise<UserDTO | null> {
  if (isMongoConnected()) {
    try {
      const doc = await UserModel.findById(id).lean();
      if (!doc) return null;
      return {
        id: String(doc._id),
        name: doc.name,
        email: doc.email,
        role: doc.role as UserRole,
        avatarUrl: doc.avatarUrl,
        createdAt: new Date(doc.createdAt).toISOString(),
      };
    } catch {
      return null;
    }
  }
  const found = memUsers.get(id);
  return found ? toUserDTO(found) : null;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
}): Promise<UserDTO> {
  const avatarUrl =
    input.role === 'admin'
      ? '/src/assets/images/avatar_admin_lead_1797067232798.jpg'
      : '/src/assets/images/avatar_member_dev_1797067234104.jpg';

  if (isMongoConnected()) {
    const doc = await UserModel.create({
      name: input.name,
      email: input.email.toLowerCase().trim(),
      passwordHash: input.passwordHash,
      role: input.role,
      avatarUrl,
    });
    return {
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      role: doc.role as UserRole,
      avatarUrl: doc.avatarUrl,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }

  const id = crypto.randomUUID();
  const user: StoredUser = {
    id,
    name: input.name,
    email: input.email.toLowerCase().trim(),
    passwordHash: input.passwordHash,
    role: input.role,
    avatarUrl,
    createdAt: new Date().toISOString(),
  };
  memUsers.set(id, user);
  return toUserDTO(user);
}

export async function listAllUsers(): Promise<UserDTO[]> {
  if (isMongoConnected()) {
    const docs = await UserModel.find({}).sort({ createdAt: -1 }).lean();
    return docs.map((doc) => ({
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      role: doc.role as UserRole,
      avatarUrl: doc.avatarUrl,
      createdAt: new Date(doc.createdAt).toISOString(),
    }));
  }
  return Array.from(memUsers.values()).map(toUserDTO);
}

export async function updateUserRole(userId: string, role: UserRole): Promise<UserDTO | null> {
  if (isMongoConnected()) {
    const doc = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { role } },
      { new: true }
    ).lean();
    if (!doc) return null;
    return {
      id: String(doc._id),
      name: doc.name,
      email: doc.email,
      role: doc.role as UserRole,
      avatarUrl: doc.avatarUrl,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }
  const existing = memUsers.get(userId);
  if (!existing) return null;
  existing.role = role;
  memUsers.set(userId, existing);
  return toUserDTO(existing);
}

function mapMongoTask(doc: {
  _id: unknown;
  title: string;
  description: string;
  status: string;
  priority: string;
  category: string;
  dueDate?: string;
  aiSummary?: string;
  attachments?: AttachmentRecord[];
  ownerId: string;
  ownerName: string;
  createdAt: Date;
  updatedAt: Date;
}): TaskDTO {
  return {
    id: String(doc._id),
    title: doc.title,
    description: doc.description,
    status: doc.status as TaskStatus,
    priority: doc.priority as TaskPriority,
    category: doc.category,
    dueDate: doc.dueDate,
    aiSummary: doc.aiSummary,
    attachments: doc.attachments || [],
    ownerId: doc.ownerId,
    ownerName: doc.ownerName,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

export async function listTasksForUser(user: UserDTO, includeAllForAdmin = false): Promise<TaskDTO[]> {
  const filter = user.role === 'admin' && includeAllForAdmin ? {} : { ownerId: user.id };
  if (isMongoConnected()) {
    const docs = await TaskModel.find(filter).sort({ createdAt: -1 }).lean();
    return docs.map(mapMongoTask);
  }
  const items = Array.from(memTasks.values()).filter((t) =>
    user.role === 'admin' && includeAllForAdmin ? true : t.ownerId === user.id
  );
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getTaskById(taskId: string, user: UserDTO): Promise<TaskDTO | null> {
  if (isMongoConnected()) {
    try {
      const doc = await TaskModel.findById(taskId).lean();
      if (!doc) return null;
      if (doc.ownerId !== user.id && user.role !== 'admin') return null;
      return mapMongoTask(doc);
    } catch {
      return null;
    }
  }
  const found = memTasks.get(taskId);
  if (!found) return null;
  if (found.ownerId !== user.id && user.role !== 'admin') return null;
  return found;
}

export async function createTask(input: {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  dueDate?: string;
  ownerId: string;
  ownerName: string;
}): Promise<TaskDTO> {
  if (isMongoConnected()) {
    const doc = await TaskModel.create({
      ...input,
      attachments: [],
    });
    return mapMongoTask(doc);
  }
  const now = new Date().toISOString();
  const task: TaskDTO = {
    id: crypto.randomUUID(),
    title: input.title,
    description: input.description,
    status: input.status,
    priority: input.priority,
    category: input.category,
    dueDate: input.dueDate,
    attachments: [],
    ownerId: input.ownerId,
    ownerName: input.ownerName,
    createdAt: now,
    updatedAt: now,
  };
  memTasks.set(task.id, task);
  return task;
}

export async function updateTask(
  taskId: string,
  user: UserDTO,
  patch: Partial<{
    title: string;
    description: string;
    status: TaskStatus;
    priority: TaskPriority;
    category: string;
    dueDate?: string;
    aiSummary?: string;
  }>
): Promise<TaskDTO | null> {
  const existing = await getTaskById(taskId, user);
  if (!existing) return null;

  if (isMongoConnected()) {
    const doc = await TaskModel.findByIdAndUpdate(
      taskId,
      { $set: patch },
      { new: true }
    ).lean();
    return doc ? mapMongoTask(doc) : null;
  }

  const updated: TaskDTO = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  memTasks.set(taskId, updated);
  return updated;
}

export async function addAttachmentToTask(
  taskId: string,
  user: UserDTO,
  attachment: AttachmentRecord
): Promise<TaskDTO | null> {
  const existing = await getTaskById(taskId, user);
  if (!existing) return null;

  if (isMongoConnected()) {
    const doc = await TaskModel.findByIdAndUpdate(
      taskId,
      { $push: { attachments: attachment } },
      { new: true }
    ).lean();
    return doc ? mapMongoTask(doc) : null;
  }

  const updated: TaskDTO = {
    ...existing,
    attachments: [...existing.attachments, attachment],
    updatedAt: new Date().toISOString(),
  };
  memTasks.set(taskId, updated);
  return updated;
}

export async function deleteTask(taskId: string, user: UserDTO): Promise<boolean> {
  const existing = await getTaskById(taskId, user);
  if (!existing) return false;

  if (isMongoConnected()) {
    await TaskModel.findByIdAndDelete(taskId);
    return true;
  }
  return memTasks.delete(taskId);
}

export async function savePdfDocumentWithChunks(input: {
  title: string;
  filename: string;
  sizeBytes: number;
  embeddingMode: 'openai' | 'lexical';
  ownerId: string;
  chunks: Array<{ chunkIndex: number; content: string; embedding: number[] }>;
}): Promise<PdfDocumentDTO> {
  if (isMongoConnected()) {
    const doc = await PdfDocumentModel.create({
      title: input.title,
      filename: input.filename,
      sizeBytes: input.sizeBytes,
      chunkCount: input.chunks.length,
      embeddingMode: input.embeddingMode,
      ownerId: input.ownerId,
    });
    const documentId = String(doc._id);
    if (input.chunks.length > 0) {
      await PdfChunkModel.insertMany(
        input.chunks.map((c) => ({
          documentId,
          ownerId: input.ownerId,
          chunkIndex: c.chunkIndex,
          content: c.content,
          embedding: c.embedding,
        }))
      );
    }
    return {
      id: documentId,
      title: doc.title,
      filename: doc.filename,
      sizeBytes: doc.sizeBytes,
      chunkCount: doc.chunkCount,
      embeddingMode: doc.embeddingMode,
      ownerId: doc.ownerId,
      createdAt: new Date(doc.createdAt).toISOString(),
    };
  }

  const documentId = crypto.randomUUID();
  const docDto: PdfDocumentDTO = {
    id: documentId,
    title: input.title,
    filename: input.filename,
    sizeBytes: input.sizeBytes,
    chunkCount: input.chunks.length,
    embeddingMode: input.embeddingMode,
    ownerId: input.ownerId,
    createdAt: new Date().toISOString(),
  };
  memDocs.set(documentId, docDto);
  memChunks.set(
    documentId,
    input.chunks.map((c) => ({
      id: crypto.randomUUID(),
      documentId,
      ownerId: input.ownerId,
      chunkIndex: c.chunkIndex,
      content: c.content,
      embedding: c.embedding,
    }))
  );
  return docDto;
}

export async function listPdfDocumentsForUser(ownerId: string): Promise<PdfDocumentDTO[]> {
  if (isMongoConnected()) {
    const docs = await PdfDocumentModel.find({ ownerId }).sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({
      id: String(d._id),
      title: d.title,
      filename: d.filename,
      sizeBytes: d.sizeBytes,
      chunkCount: d.chunkCount,
      embeddingMode: d.embeddingMode,
      ownerId: d.ownerId,
      createdAt: new Date(d.createdAt).toISOString(),
    }));
  }
  return Array.from(memDocs.values())
    .filter((d) => d.ownerId === ownerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getPdfDocumentForOwner(
  documentId: string,
  ownerId: string
): Promise<PdfDocumentDTO | null> {
  if (isMongoConnected()) {
    try {
      const doc = await PdfDocumentModel.findOne({ _id: documentId, ownerId }).lean();
      if (!doc) return null;
      return {
        id: String(doc._id),
        title: doc.title,
        filename: doc.filename,
        sizeBytes: doc.sizeBytes,
        chunkCount: doc.chunkCount,
        embeddingMode: doc.embeddingMode,
        ownerId: doc.ownerId,
        createdAt: new Date(doc.createdAt).toISOString(),
      };
    } catch {
      return null;
    }
  }
  const found = memDocs.get(documentId);
  if (!found || found.ownerId !== ownerId) return null;
  return found;
}

export async function getPdfChunksForOwner(
  documentId: string,
  ownerId: string
): Promise<StoredChunk[]> {
  if (isMongoConnected()) {
    const chunks = await PdfChunkModel.find({ documentId, ownerId })
      .sort({ chunkIndex: 1 })
      .lean();
    return chunks.map((c) => ({
      id: String(c._id),
      documentId: c.documentId,
      ownerId: c.ownerId,
      chunkIndex: c.chunkIndex,
      content: c.content,
      embedding: c.embedding || [],
    }));
  }
  const list = memChunks.get(documentId) || [];
  return list.filter((c) => c.ownerId === ownerId);
}

export async function deletePdfDocumentForOwner(
  documentId: string,
  ownerId: string
): Promise<boolean> {
  if (isMongoConnected()) {
    const deleted = await PdfDocumentModel.findOneAndDelete({ _id: documentId, ownerId });
    if (!deleted) return false;
    await PdfChunkModel.deleteMany({ documentId, ownerId });
    return true;
  }
  const found = memDocs.get(documentId);
  if (!found || found.ownerId !== ownerId) return false;
  memDocs.delete(documentId);
  memChunks.delete(documentId);
  return true;
}

// -----------------------------------------------------------------------------
// WhatsApp-style 2-person Direct Messaging Store
// -----------------------------------------------------------------------------

function mapMongoDirectMessage(doc: {
  _id: unknown;
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
  attachment?: AttachmentRecord;
  replyTo?: DirectMessageReplyRef;
  status: string;
  createdAt: Date;
}): DirectMessageDTO {
  return {
    id: String(doc._id),
    senderId: doc.senderId,
    senderName: doc.senderName,
    recipientId: doc.recipientId,
    text: doc.text || '',
    attachment: doc.attachment,
    replyTo: doc.replyTo,
    status: (doc.status as DirectMessageStatus) || 'sent',
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

export async function createDirectMessage(input: {
  senderId: string;
  senderName: string;
  recipientId: string;
  text: string;
  attachment?: AttachmentRecord;
  replyTo?: DirectMessageReplyRef;
  status: DirectMessageStatus;
}): Promise<DirectMessageDTO> {
  if (isMongoConnected()) {
    const doc = await DirectMessageModel.create({
      senderId: input.senderId,
      senderName: input.senderName,
      recipientId: input.recipientId,
      text: input.text,
      attachment: input.attachment,
      replyTo: input.replyTo,
      status: input.status,
    });
    return mapMongoDirectMessage(doc);
  }

  const msg: DirectMessageDTO = {
    id: crypto.randomUUID(),
    senderId: input.senderId,
    senderName: input.senderName,
    recipientId: input.recipientId,
    text: input.text,
    attachment: input.attachment,
    replyTo: input.replyTo,
    status: input.status,
    createdAt: new Date().toISOString(),
  };
  memDirectMessages.push(msg);
  if (memDirectMessages.length > 2000) {
    memDirectMessages.shift();
  }
  return msg;
}

export async function listConversationMessages(
  userId: string,
  peerId: string,
  limit = 120
): Promise<DirectMessageDTO[]> {
  if (isMongoConnected()) {
    const docs = await DirectMessageModel.find({
      $or: [
        { senderId: userId, recipientId: peerId },
        { senderId: peerId, recipientId: userId },
      ],
    })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean();
    return docs.map(mapMongoDirectMessage);
  }

  return memDirectMessages
    .filter(
      (m) =>
        (m.senderId === userId && m.recipientId === peerId) ||
        (m.senderId === peerId && m.recipientId === userId)
    )
    .slice(-limit);
}

export async function markMessagesRead(
  readerId: string,
  peerId: string
): Promise<string[]> {
  if (isMongoConnected()) {
    const unread = await DirectMessageModel.find(
      {
        senderId: peerId,
        recipientId: readerId,
        status: { $ne: 'read' },
      },
      { _id: 1 }
    ).lean();
    const ids = unread.map((d) => String(d._id));
    if (ids.length > 0) {
      await DirectMessageModel.updateMany(
        { _id: { $in: ids } },
        { $set: { status: 'read' } }
      );
    }
    return ids;
  }

  const updatedIds: string[] = [];
  for (const m of memDirectMessages) {
    if (m.senderId === peerId && m.recipientId === readerId && m.status !== 'read') {
      m.status = 'read';
      updatedIds.push(m.id);
    }
  }
  return updatedIds;
}

export async function markPendingMessagesDelivered(
  recipientId: string
): Promise<Array<{ senderId: string; messageIds: string[] }>> {
  const grouped = new Map<string, string[]>();

  if (isMongoConnected()) {
    const pending = await DirectMessageModel.find(
      { recipientId, status: 'sent' },
      { _id: 1, senderId: 1 }
    ).lean();
    if (pending.length === 0) return [];
    const ids = pending.map((d) => d._id);
    await DirectMessageModel.updateMany(
      { _id: { $in: ids } },
      { $set: { status: 'delivered' } }
    );
    for (const p of pending) {
      const list = grouped.get(p.senderId) || [];
      list.push(String(p._id));
      grouped.set(p.senderId, list);
    }
  } else {
    for (const m of memDirectMessages) {
      if (m.recipientId === recipientId && m.status === 'sent') {
        m.status = 'delivered';
        const list = grouped.get(m.senderId) || [];
        list.push(m.id);
        grouped.set(m.senderId, list);
      }
    }
  }

  return Array.from(grouped.entries()).map(([senderId, messageIds]) => ({
    senderId,
    messageIds,
  }));
}

export async function listChatContactsForUser(
  currentUserId: string,
  onlineUserIds: Set<string>
): Promise<ChatContactDTO[]> {
  const allUsers = await listAllUsers();
  const peers = allUsers.filter((u) => u.id !== currentUserId);
  if (peers.length === 0) return [];

  let relevantMessages: DirectMessageDTO[] = [];
  if (isMongoConnected()) {
    const docs = await DirectMessageModel.find({
      $or: [{ senderId: currentUserId }, { recipientId: currentUserId }],
    })
      .sort({ createdAt: 1 })
      .lean();
    relevantMessages = docs.map(mapMongoDirectMessage);
  } else {
    relevantMessages = memDirectMessages.filter(
      (m) => m.senderId === currentUserId || m.recipientId === currentUserId
    );
  }

  const contacts: ChatContactDTO[] = peers.map((peer) => {
    const convo = relevantMessages.filter(
      (m) => m.senderId === peer.id || m.recipientId === peer.id
    );
    const last = convo[convo.length - 1];
    const unreadCount = convo.filter(
      (m) => m.senderId === peer.id && m.recipientId === currentUserId && m.status !== 'read'
    ).length;

    return {
      id: peer.id,
      name: peer.name,
      role: peer.role,
      avatarUrl: peer.avatarUrl,
      online: onlineUserIds.has(peer.id),
      unreadCount,
      lastMessage: last
        ? {
            text:
              last.text ||
              (last.attachment ? `Attachment: ${last.attachment.filename}` : ''),
            createdAt: last.createdAt,
            senderId: last.senderId,
            status: last.status,
          }
        : undefined,
    };
  });

  contacts.sort((a, b) => {
    const aTime = a.lastMessage?.createdAt || '';
    const bTime = b.lastMessage?.createdAt || '';
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    if (a.online !== b.online) return a.online ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return contacts;
}

export async function userCanAccessChatAttachment(
  uploadUrl: string,
  userId: string
): Promise<boolean> {
  if (isMongoConnected()) {
    const found = await DirectMessageModel.findOne({
      'attachment.url': uploadUrl,
      $or: [{ senderId: userId }, { recipientId: userId }],
    })
      .select('_id')
      .lean();
    return Boolean(found);
  }
  return memDirectMessages.some(
    (m) =>
      m.attachment?.url === uploadUrl &&
      (m.senderId === userId || m.recipientId === userId)
  );
}
