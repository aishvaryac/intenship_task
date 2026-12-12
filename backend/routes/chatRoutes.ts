import { Router, type Response } from 'express';
import { sendDirectMessageSchema } from '../../shared/schemas.ts';
import { recordAudit } from '../config/logger.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { uploadLimiter } from '../middleware/rateLimit.ts';
import {
  createDirectMessage,
  findUserById,
  listChatContactsForUser,
  listConversationMessages,
  markMessagesRead,
} from '../services/store.ts';
import { storeTaskAttachment, uploadMiddleware } from '../services/uploadService.ts';
import {
  emitDirectMessageToParticipants,
  emitReadReceiptToPeer,
  getOnlineUserIds,
  isUserOnline,
} from '../sockets/socketHandler.ts';

export const chatRouter = Router();

chatRouter.use(requireAuth);

// List all registered workspace members (excluding self) with live presence, unread count & last message
chatRouter.get('/contacts', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const onlineIds = getOnlineUserIds();
  const contacts = await listChatContactsForUser(user.id, onlineIds);
  res.json({ success: true, contacts });
});

// Load 1-on-1 conversation history and automatically mark incoming messages as read
chatRouter.get('/messages/:peerId', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const peerId = req.params.peerId;
  if (!peerId || peerId === user.id) {
    res.status(400).json({ success: false, message: 'Valid recipient ID is required' });
    return;
  }

  const peer = await findUserById(peerId);
  if (!peer) {
    res.status(404).json({ success: false, message: 'Contact not found' });
    return;
  }

  const readIds = await markMessagesRead(user.id, peerId);
  if (readIds.length > 0) {
    emitReadReceiptToPeer({
      readerId: user.id,
      peerId,
      messageIds: readIds,
    });
  }

  const messages = await listConversationMessages(user.id, peerId);
  res.json({
    success: true,
    peer: {
      id: peer.id,
      name: peer.name,
      role: peer.role,
      avatarUrl: peer.avatarUrl,
      online: isUserOnline(peer.id),
    },
    messages,
  });
});

// Send a direct message over REST (also pushes live via Socket.IO to both users)
chatRouter.post('/messages/:peerId', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const peerId = req.params.peerId;
  if (!peerId || peerId === user.id) {
    res.status(400).json({ success: false, message: 'Cannot send a direct message to yourself' });
    return;
  }

  const peer = await findUserById(peerId);
  if (!peer) {
    res.status(404).json({ success: false, message: 'Recipient not found' });
    return;
  }

  const parsed = sendDirectMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Invalid message payload',
    });
    return;
  }

  const message = await createDirectMessage({
    senderId: user.id,
    senderName: user.name,
    recipientId: peerId,
    text: parsed.data.text,
    attachment: parsed.data.attachment,
    replyTo: parsed.data.replyTo,
    status: isUserOnline(peerId) ? 'delivered' : 'sent',
  });

  emitDirectMessageToParticipants(message);

  recordAudit({
    action: 'DM_REST_SEND',
    actorId: user.id,
    actorEmail: user.email,
    actorRole: user.role,
    target: `user:${peerId}`,
    ip: req.ip,
    message: 'Sent direct message via REST API',
  });

  res.status(201).json({ success: true, message });
});

// Explicitly mark messages from peerId -> currentUser as read
chatRouter.post('/messages/:peerId/read', async (req: AuthenticatedRequest, res: Response) => {
  const user = req.user!;
  const peerId = req.params.peerId;
  if (!peerId || peerId === user.id) {
    res.status(400).json({ success: false, message: 'Valid peer ID required' });
    return;
  }

  const messageIds = await markMessagesRead(user.id, peerId);
  if (messageIds.length > 0) {
    emitReadReceiptToPeer({
      readerId: user.id,
      peerId,
      messageIds,
    });
  }

  res.json({ success: true, readCount: messageIds.length, messageIds });
});

// Upload an image or PDF attachment for direct chat sharing (5MB + magic bytes validated)
chatRouter.post(
  '/upload',
  uploadLimiter,
  (req: AuthenticatedRequest, res: Response, next) => {
    uploadMiddleware.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({
          success: false,
          message: err instanceof Error ? err.message : 'Attachment upload rejected',
        });
        return;
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    if (!req.file) {
      res.status(400).json({ success: false, message: 'No attachment provided' });
      return;
    }

    try {
      const attachment = await storeTaskAttachment(req.file, user.id);
      recordAudit({
        action: 'DM_ATTACHMENT_UPLOAD',
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        target: `upload:${attachment.id}`,
        ip: req.ip,
        message: `Uploaded chat attachment ${attachment.filename}`,
      });
      res.status(201).json({ success: true, attachment });
    } catch (err) {
      res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Attachment upload failed',
      });
    }
  }
);
