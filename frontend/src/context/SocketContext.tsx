import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { AttachmentRecord, DirectMessageDTO, DirectMessageReplyRef } from '../../../shared/schemas';
import { useAuth } from './AuthContext';

export interface LiveWorkspaceEvent {
  id: string;
  type: 'task:created' | 'task:updated' | 'task:deleted' | 'chat:message' | 'system:info';
  actorName: string;
  actorRole: string;
  summary: string;
  timestamp: string;
}

export interface LiveChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  text: string;
  timestamp: string;
}

export interface PresenceEntry {
  socketId: string;
  userId?: string;
  name: string;
  role: string;
}

export interface AboutAckPayload {
  socketId: string;
  echoedMessage: string;
  serverTimestamp: string;
  authenticatedUser: string | null;
}

interface SocketContextValue {
  connected: boolean;
  socketId: string | null;
  events: LiveWorkspaceEvent[];
  messages: LiveChatMessage[];
  presence: PresenceEntry[];
  onlineUserIds: string[];
  directMessages: Record<string, DirectMessageDTO[]>;
  typingUsers: Record<string, boolean>;
  contactsVersion: number;
  lastAboutAck: AboutAckPayload | null;
  socketError: string | null;
  sendChatMessage: (text: string) => void;
  sendAboutPing: (text: string) => void;
  sendDirectMessage: (input: {
    recipientId: string;
    text: string;
    attachment?: AttachmentRecord;
    replyTo?: DirectMessageReplyRef;
  }) => Promise<DirectMessageDTO>;
  emitTyping: (recipientId: string, isTyping: boolean) => void;
  markConversationRead: (peerId: string) => void;
  setConversationMessages: (peerId: string, msgs: DirectMessageDTO[]) => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const currentUserIdRef = useRef<string | null>(null);

  const [connected, setConnected] = useState(false);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [events, setEvents] = useState<LiveWorkspaceEvent[]>([]);
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [presence, setPresence] = useState<PresenceEntry[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [directMessages, setDirectMessages] = useState<Record<string, DirectMessageDTO[]>>({});
  const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});
  const [contactsVersion, setContactsVersion] = useState(0);
  const [lastAboutAck, setLastAboutAck] = useState<AboutAckPayload | null>(null);
  const [socketError, setSocketError] = useState<string | null>(null);

  useEffect(() => {
    currentUserIdRef.current = user?.id || null;
  }, [user?.id]);

  useEffect(() => {
    const socket = io(window.location.origin, {
      withCredentials: true,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      setSocketId(socket.id || null);
      setSocketError(null);
    });

    socket.on('disconnect', () => {
      setConnected(false);
      setSocketId(null);
    });

    socket.on(
      'workspace:init',
      (payload: {
        events?: LiveWorkspaceEvent[];
        messages?: LiveChatMessage[];
        presence?: PresenceEntry[];
        onlineUserIds?: string[];
      }) => {
        if (payload.events) setEvents(payload.events);
        if (payload.messages) setMessages(payload.messages);
        if (payload.presence) setPresence(payload.presence);
        if (payload.onlineUserIds) {
          setOnlineUserIds(payload.onlineUserIds);
          setContactsVersion((v) => v + 1);
        }
      }
    );

    socket.on('workspace:event', (evt: LiveWorkspaceEvent) => {
      setEvents((prev) => {
        if (prev.some((e) => e.id === evt.id)) return prev;
        return [evt, ...prev].slice(0, 60);
      });
    });

    socket.on('chat:message', (msg: LiveChatMessage) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg].slice(-80);
      });
    });

    socket.on('presence:update', (list: PresenceEntry[]) => {
      setPresence(list);
    });

    socket.on('dm:online-users', (ids: string[]) => {
      setOnlineUserIds(ids);
      setContactsVersion((v) => v + 1);
    });

    socket.on('dm:contacts-refresh', () => {
      setContactsVersion((v) => v + 1);
    });

    socket.on('dm:new', (msg: DirectMessageDTO) => {
      const me = currentUserIdRef.current;
      if (!me) return;
      const peerId = msg.senderId === me ? msg.recipientId : msg.senderId;

      setDirectMessages((prev) => {
        const list = prev[peerId] || [];
        if (list.some((m) => m.id === msg.id)) return prev;
        return {
          ...prev,
          [peerId]: [...list, msg],
        };
      });
      setContactsVersion((v) => v + 1);
    });

    socket.on(
      'dm:typing',
      (payload: { fromUserId: string; isTyping: boolean }) => {
        setTypingUsers((prev) => ({
          ...prev,
          [payload.fromUserId]: payload.isTyping,
        }));
      }
    );

    socket.on(
      'dm:read-receipt',
      (payload: { readerId: string; peerId: string; messageIds: string[] }) => {
        const me = currentUserIdRef.current;
        if (!me || payload.messageIds.length === 0) return;
        const convoPeerId = payload.readerId === me ? payload.peerId : payload.readerId;
        const idSet = new Set(payload.messageIds);

        setDirectMessages((prev) => {
          const list = prev[convoPeerId];
          if (!list) return prev;
          return {
            ...prev,
            [convoPeerId]: list.map((m) =>
              idSet.has(m.id) ? { ...m, status: 'read' } : m
            ),
          };
        });
        setContactsVersion((v) => v + 1);
      }
    );

    socket.on(
      'dm:delivered',
      (payload: { recipientId: string; messageIds: string[] }) => {
        const idSet = new Set(payload.messageIds);
        setDirectMessages((prev) => {
          const list = prev[payload.recipientId];
          if (!list) return prev;
          return {
            ...prev,
            [payload.recipientId]: list.map((m) =>
              idSet.has(m.id) && m.status === 'sent' ? { ...m, status: 'delivered' } : m
            ),
          };
        });
        setContactsVersion((v) => v + 1);
      }
    );

    socket.on('about:message-ack', (ack: AboutAckPayload) => {
      setLastAboutAck(ack);
    });

    socket.on('socket:error', (err: { message?: string }) => {
      setSocketError(err.message || 'Socket error');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, user?.id]);

  const sendChatMessage = useCallback((text: string) => {
    if (!socketRef.current) return;
    setSocketError(null);
    socketRef.current.emit('chat:send', text);
  }, []);

  const sendAboutPing = useCallback((text: string) => {
    if (!socketRef.current) return;
    setSocketError(null);
    socketRef.current.emit('about:send-message', text);
  }, []);

  const sendDirectMessage = useCallback(
    (input: {
      recipientId: string;
      text: string;
      attachment?: AttachmentRecord;
      replyTo?: DirectMessageReplyRef;
    }): Promise<DirectMessageDTO> => {
      return new Promise((resolve, reject) => {
        const sock = socketRef.current;
        if (!sock || !sock.connected) {
          reject(new Error('Socket disconnected'));
          return;
        }
        sock.emit(
          'dm:send',
          input,
          (res: { success: boolean; message?: DirectMessageDTO; error?: string }) => {
            if (!res?.success || !res.message) {
              reject(new Error(res?.error || 'Failed to send message'));
              return;
            }
            resolve(res.message);
          }
        );
      });
    },
    []
  );

  const emitTyping = useCallback((recipientId: string, isTyping: boolean) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('dm:typing', { recipientId, isTyping });
  }, []);

  const markConversationRead = useCallback((peerId: string) => {
    if (!socketRef.current?.connected) return;
    socketRef.current.emit('dm:mark-read', { peerId });
  }, []);

  const setConversationMessages = useCallback(
    (peerId: string, msgs: DirectMessageDTO[]) => {
      setDirectMessages((prev) => ({
        ...prev,
        [peerId]: msgs,
      }));
    },
    []
  );

  return (
    <SocketContext.Provider
      value={{
        connected,
        socketId,
        events,
        messages,
        presence,
        onlineUserIds,
        directMessages,
        typingUsers,
        contactsVersion,
        lastAboutAck,
        socketError,
        sendChatMessage,
        sendAboutPing,
        sendDirectMessage,
        emitTyping,
        markConversationRead,
        setConversationMessages,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
