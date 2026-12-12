import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import {
  sanitizeText,
  sendDirectMessageSchema,
  type DirectMessageDTO,
  type UserDTO,
} from '../../shared/schemas.ts';
import { getAllowedOrigins } from '../config/env.ts';
import { logger, recordAudit } from '../config/logger.ts';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../middleware/auth.ts';
import {
  addWorkspaceEvent,
  createDirectMessage,
  findUserById,
  getWorkspaceEvents,
  markMessagesRead,
  markPendingMessagesDelivered,
} from '../services/store.ts';

function parseCookieHeader(header: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

let ioInstance: SocketIOServer | null = null;

interface ChatMessagePayload {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  text: string;
  timestamp: string;
}

const recentChatMessages: ChatMessagePayload[] = [];
const activePresence = new Map<string, { userId: string; name: string; role: string }>();
const onlineUserSockets = new Map<string, Set<string>>();

export function getOnlineUserIds(): Set<string> {
  return new Set(onlineUserSockets.keys());
}

export function isUserOnline(userId: string): boolean {
  const set = onlineUserSockets.get(userId);
  return Boolean(set && set.size > 0);
}

function getPresenceList() {
  return Array.from(activePresence.entries()).map(([socketId, info]) => ({
    socketId,
    userId: info.userId,
    name: info.name,
    role: info.role,
  }));
}

function emitPresenceUpdate(io: SocketIOServer) {
  io.to('workspace:authenticated').emit('presence:update', getPresenceList());
  io.to('workspace:authenticated').emit('dm:online-users', Array.from(onlineUserSockets.keys()));
}

export function emitDirectMessageToParticipants(msg: DirectMessageDTO): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${msg.recipientId}`).emit('dm:new', msg);
  ioInstance.to(`user:${msg.senderId}`).emit('dm:new', msg);
}

export function emitReadReceiptToPeer(payload: {
  readerId: string;
  peerId: string;
  messageIds: string[];
}): void {
  if (!ioInstance || payload.messageIds.length === 0) return;
  ioInstance.to(`user:${payload.peerId}`).emit('dm:read-receipt', payload);
  ioInstance.to(`user:${payload.readerId}`).emit('dm:read-receipt', payload);
}

export function emitContactDirectoryUpdated(): void {
  if (!ioInstance) return;
  ioInstance.to('workspace:authenticated').emit('dm:contacts-refresh');
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const allowed = getAllowedOrigins();
  const io = new SocketIOServer(httpServer, {
    cors: {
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
        callback(new Error('Socket origin rejected'));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authToken =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token
          : undefined;
      let cookieToken: string | undefined;
      if (socket.handshake.headers.cookie) {
        const parsed = parseCookieHeader(socket.handshake.headers.cookie);
        cookieToken = parsed[AUTH_COOKIE_NAME];
      }
      const token = authToken || cookieToken;
      if (token) {
        const payload = verifyAuthToken(token);
        if (payload) {
          const user = await findUserById(payload.sub);
          if (user) {
            (socket.data as { user?: UserDTO }).user = user;
          }
        }
      }
      next();
    } catch {
      next();
    }
  });

  io.on('connection', async (socket: Socket) => {
    const user = (socket.data as { user?: UserDTO }).user;
    logger.info(`[Socket.IO] Client connected: ${socket.id} (${user ? user.email : 'guest'})`);

    if (user) {
      activePresence.set(socket.id, { userId: user.id, name: user.name, role: user.role });
      const userSet = onlineUserSockets.get(user.id) || new Set<string>();
      userSet.add(socket.id);
      onlineUserSockets.set(user.id, userSet);

      socket.join('workspace:authenticated');
      socket.join(`user:${user.id}`);

      // Upgrade any queued 'sent' messages for this user to 'delivered'
      const deliveredBatches = await markPendingMessagesDelivered(user.id).catch(() => []);
      for (const batch of deliveredBatches) {
        io.to(`user:${batch.senderId}`).emit('dm:delivered', {
          recipientId: user.id,
          messageIds: batch.messageIds,
        });
      }

      emitPresenceUpdate(io);
    }

    socket.emit('workspace:init', {
      authenticated: Boolean(user),
      events: user ? getWorkspaceEvents(30) : [],
      messages: user ? recentChatMessages.slice(-40) : [],
      presence: user ? getPresenceList() : [],
      onlineUserIds: user ? Array.from(onlineUserSockets.keys()) : [],
    });

    // About page Socket.IO connectivity test event
    socket.on('about:send-message', (rawMessage: unknown) => {
      const text =
        typeof rawMessage === 'string' ? sanitizeText(rawMessage).slice(0, 300) : 'Hello Server!';
      logger.info(`[Socket.IO] About page message received | ID=${socket.id} | Message=${text}`);
      socket.emit('about:message-ack', {
        socketId: socket.id,
        echoedMessage: text,
        serverTimestamp: new Date().toISOString(),
        authenticatedUser: user ? user.email : null,
      });
    });

    // Authenticated team group chat
    socket.on('chat:send', (rawText: unknown) => {
      if (!user) {
        socket.emit('socket:error', { message: 'Sign in required to send workspace chat messages.' });
        return;
      }
      if (typeof rawText !== 'string') return;
      const cleanText = sanitizeText(rawText).slice(0, 600);
      if (!cleanText) return;

      const msg: ChatMessagePayload = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        senderId: user.id,
        senderName: user.name,
        senderRole: user.role,
        text: cleanText,
        timestamp: new Date().toISOString(),
      };
      recentChatMessages.push(msg);
      if (recentChatMessages.length > 60) {
        recentChatMessages.shift();
      }

      const evt = addWorkspaceEvent({
        type: 'chat:message',
        actorName: user.name,
        actorRole: user.role,
        summary: `${user.name}: ${cleanText.slice(0, 90)}`,
      });

      recordAudit({
        action: 'SOCKET_CHAT_MESSAGE',
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        target: 'workspace:chat',
        message: 'Sent live workspace chat notification',
      });

      io.to('workspace:authenticated').emit('chat:message', msg);
      io.to('workspace:authenticated').emit('workspace:event', evt);
    });

    // 1-on-1 WhatsApp-style Direct Message over Socket.IO
    socket.on(
      'dm:send',
      async (
        payload: {
          recipientId?: string;
          text?: string;
          attachment?: DirectMessageDTO['attachment'];
          replyTo?: DirectMessageDTO['replyTo'];
        },
        ack?: (res: { success: boolean; message?: DirectMessageDTO; error?: string }) => void
      ) => {
        if (!user) {
          ack?.({ success: false, error: 'Authentication required' });
          socket.emit('socket:error', { message: 'Sign in required to send direct messages.' });
          return;
        }
        const recipientId = typeof payload?.recipientId === 'string' ? payload.recipientId.trim() : '';
        if (!recipientId || recipientId === user.id) {
          ack?.({ success: false, error: 'Select a valid teammate to message' });
          return;
        }

        const recipient = await findUserById(recipientId);
        if (!recipient) {
          ack?.({ success: false, error: 'Recipient account not found' });
          return;
        }

        const parsed = sendDirectMessageSchema.safeParse({
          text: payload?.text ?? '',
          attachment: payload?.attachment,
          replyTo: payload?.replyTo,
        });
        if (!parsed.success) {
          ack?.({
            success: false,
            error: parsed.error.issues[0]?.message || 'Invalid message',
          });
          return;
        }

        const saved = await createDirectMessage({
          senderId: user.id,
          senderName: user.name,
          recipientId,
          text: parsed.data.text,
          attachment: parsed.data.attachment,
          replyTo: parsed.data.replyTo,
          status: isUserOnline(recipientId) ? 'delivered' : 'sent',
        });

        io.to(`user:${recipientId}`).emit('dm:new', saved);
        io.to(`user:${user.id}`).emit('dm:new', saved);

        recordAudit({
          action: 'DM_SOCKET_SEND',
          actorId: user.id,
          actorEmail: user.email,
          actorRole: user.role,
          target: `user:${recipientId}`,
          message: 'Sent direct message over Socket.IO',
        });

        ack?.({ success: true, message: saved });
      }
    );

    // 1-on-1 Typing indicator
    socket.on('dm:typing', (payload: { recipientId?: string; isTyping?: boolean }) => {
      if (!user) return;
      const recipientId = typeof payload?.recipientId === 'string' ? payload.recipientId.trim() : '';
      if (!recipientId || recipientId === user.id) return;
      io.to(`user:${recipientId}`).emit('dm:typing', {
        fromUserId: user.id,
        isTyping: Boolean(payload?.isTyping),
      });
    });

    // 1-on-1 Read receipts
    socket.on('dm:mark-read', async (payload: { peerId?: string }) => {
      if (!user) return;
      const peerId = typeof payload?.peerId === 'string' ? payload.peerId.trim() : '';
      if (!peerId || peerId === user.id) return;
      const messageIds = await markMessagesRead(user.id, peerId);
      if (messageIds.length > 0) {
        emitReadReceiptToPeer({
          readerId: user.id,
          peerId,
          messageIds,
        });
      }
    });

    socket.on('disconnect', () => {
      const removed = activePresence.delete(socket.id);
      if (user) {
        const userSet = onlineUserSockets.get(user.id);
        if (userSet) {
          userSet.delete(socket.id);
          if (userSet.size === 0) {
            onlineUserSockets.delete(user.id);
          }
        }
      }
      if (removed) {
        emitPresenceUpdate(io);
      }
    });
  });

  ioInstance = io;
  return io;
}

export function broadcastWorkspaceEvent(event: {
  type: 'task:created' | 'task:updated' | 'task:deleted' | 'system:info';
  actorName: string;
  actorRole: string;
  summary: string;
}): void {
  const saved = addWorkspaceEvent(event);
  if (ioInstance) {
    ioInstance.to('workspace:authenticated').emit('workspace:event', saved);
  }
}
