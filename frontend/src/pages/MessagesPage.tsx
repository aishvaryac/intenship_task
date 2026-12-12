import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Download,
  FileText,
  Hash,
  MessageCircle,
  Paperclip,
  RefreshCw,
  Reply,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import type {
  AttachmentRecord,
  ChatContactDTO,
  DirectMessageDTO,
  DirectMessageReplyRef,
} from '../../../shared/schemas';
import { AuthPanel } from '../components/AuthPanel';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function ProtectedAttachment({
  attachment,
  outgoing,
}: {
  attachment: AttachmentRecord;
  outgoing: boolean;
}) {
  const { token } = useAuth();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const isImage = attachment.mimeType.startsWith('image/');
  const isProtectedLocal = attachment.url.startsWith('/api/uploads/');

  useEffect(() => {
    if (!isProtectedLocal) {
      setBlobUrl(attachment.url);
      return;
    }
    let active = true;
    let createdUrl: string | null = null;

    const headers: Record<string, string> = { 'X-Requested-With': 'PulseWorks-Client' };
    if (token) headers.Authorization = `Bearer ${token}`;

    fetch(attachment.url, { headers, credentials: 'include' })
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => undefined);

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [attachment.url, isProtectedLocal, token]);

  if (isImage && blobUrl) {
    return (
      <a
        href={blobUrl}
        target="_blank"
        rel="noreferrer"
        className="block mb-1.5 overflow-hidden rounded-lg border border-black/10 dark:border-white/10"
      >
        <img
          src={blobUrl}
          alt={attachment.filename}
          className="max-h-52 w-full object-cover"
        />
      </a>
    );
  }

  return (
    <a
      href={blobUrl || attachment.url}
      download={attachment.filename}
      target="_blank"
      rel="noreferrer"
      className={`mb-1.5 flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs border ${
        outgoing
          ? 'bg-emerald-800/60 border-emerald-600/50 text-emerald-50 hover:bg-emerald-800'
          : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800'
      }`}
    >
      <FileText className="w-4 h-4 shrink-0" />
      <span className="truncate font-medium flex-1">{attachment.filename}</span>
      <Download className="w-3.5 h-3.5 shrink-0 opacity-80" />
    </a>
  );
}

export function MessagesPage() {
  const { user, apiFetch } = useAuth();
  const {
    connected,
    onlineUserIds,
    directMessages,
    typingUsers,
    contactsVersion,
    messages: groupMessages,
    presence,
    sendChatMessage,
    sendDirectMessage,
    emitTyping,
    markConversationRead,
    setConversationMessages,
  } = useSocket();

  const [contacts, setContacts] = useState<ChatContactDTO[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTarget, setActiveTarget] = useState<'group' | string | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [composerText, setComposerText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<AttachmentRecord | null>(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [replyTo, setReplyTo] = useState<DirectMessageReplyRef | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingActiveRef = useRef(false);

  const loadContacts = useCallback(async () => {
    if (!user) return;
    setLoadingContacts(true);
    try {
      const res = await apiFetch<{ contacts: ChatContactDTO[] }>('/api/chat/contacts');
      const list = res.contacts || [];
      setContacts(list);
      setActiveTarget((prev) => {
        if (prev) return prev;
        return list.length > 0 ? list[0].id : 'group';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load contacts');
    } finally {
      setLoadingContacts(false);
    }
  }, [user, apiFetch]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts, contactsVersion]);

  const loadConversation = useCallback(
    async (peerId: string) => {
      if (!user || peerId === 'group') return;
      setLoadingThread(true);
      setError(null);
      try {
        const res = await apiFetch<{ messages: DirectMessageDTO[] }>(
          `/api/chat/messages/${peerId}`
        );
        setConversationMessages(peerId, res.messages || []);
        setContacts((prev) =>
          prev.map((c) => (c.id === peerId ? { ...c, unreadCount: 0 } : c))
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load conversation');
      } finally {
        setLoadingThread(false);
      }
    },
    [user, apiFetch, setConversationMessages]
  );

  useEffect(() => {
    if (activeTarget && activeTarget !== 'group') {
      void loadConversation(activeTarget);
    }
  }, [activeTarget, loadConversation]);

  const activeMessages = useMemo(() => {
    if (!activeTarget || activeTarget === 'group') return [];
    return directMessages[activeTarget] || [];
  }, [activeTarget, directMessages]);

  // Automatically mark newly arriving messages in the active open chat as read
  useEffect(() => {
    if (!user || !activeTarget || activeTarget === 'group') return;
    const hasUnreadFromPeer = activeMessages.some(
      (m) => m.senderId === activeTarget && m.recipientId === user.id && m.status !== 'read'
    );
    if (hasUnreadFromPeer) {
      markConversationRead(activeTarget);
      setContacts((prev) =>
        prev.map((c) => (c.id === activeTarget ? { ...c, unreadCount: 0 } : c))
      );
    }
  }, [user, activeTarget, activeMessages, markConversationRead]);

  // Smooth scroll to latest message
  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, groupMessages.length, activeTarget]);

  const stopTypingSignal = useCallback(
    (peerId: string) => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }
      if (isTypingActiveRef.current) {
        isTypingActiveRef.current = false;
        emitTyping(peerId, false);
      }
    },
    [emitTyping]
  );

  const handleComposerChange = (val: string) => {
    setComposerText(val);
    if (!activeTarget || activeTarget === 'group') return;

    if (!isTypingActiveRef.current && val.trim().length > 0) {
      isTypingActiveRef.current = true;
      emitTyping(activeTarget, true);
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      stopTypingSignal(activeTarget);
    }, 1500);
  };

  const handleAttachFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Chat attachment exceeds the 5 MB limit.');
      return;
    }
    setUploadingAttachment(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ attachment: AttachmentRecord }>('/api/chat/upload', {
        method: 'POST',
        body: formData,
      });
      setPendingAttachment(res.attachment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload attachment');
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTarget) return;
    const text = composerText.trim();

    if (activeTarget === 'group') {
      if (!text) return;
      sendChatMessage(text);
      setComposerText('');
      return;
    }

    if (!text && !pendingAttachment) return;
    setSending(true);
    setError(null);
    stopTypingSignal(activeTarget);

    try {
      if (connected) {
        await sendDirectMessage({
          recipientId: activeTarget,
          text,
          attachment: pendingAttachment || undefined,
          replyTo: replyTo || undefined,
        });
      } else {
        const res = await apiFetch<{ message: DirectMessageDTO }>(
          `/api/chat/messages/${activeTarget}`,
          {
            method: 'POST',
            body: JSON.stringify({
              text,
              attachment: pendingAttachment || undefined,
              replyTo: replyTo || undefined,
            }),
          }
        );
        setConversationMessages(activeTarget, [...activeMessages, res.message]);
      }

      setComposerText('');
      setPendingAttachment(null);
      setReplyTo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message failed to send');
    } finally {
      setSending(false);
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/auth`);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      setError('Copy the URL from your browser bar to open a second user session.');
    }
  };

  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);

  const enrichedContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contacts
      .map((c) => ({
        ...c,
        online: c.online || onlineSet.has(c.id),
      }))
      .filter((c) => !q || c.name.toLowerCase().includes(q));
  }, [contacts, onlineSet, searchQuery]);

  const selectedPeer = useMemo(
    () =>
      activeTarget && activeTarget !== 'group'
        ? enrichedContacts.find((c) => c.id === activeTarget) || null
        : null,
    [activeTarget, enrichedContacts]
  );

  if (!user) {
    return (
      <div className="space-y-4">
        <div className="max-w-md mx-auto text-center space-y-1">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Team & Direct Messages
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sign in or register an account to message teammates in real time.
          </p>
        </div>
        <AuthPanel />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError(null)} className="font-medium">
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex h-[calc(100vh-9.5rem)] min-h-[540px]">
        {/* Left Pane: Contacts & Channels */}
        <aside
          className={`w-full md:w-[320px] shrink-0 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900 ${
            activeTarget ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  className="w-9 h-9 rounded-full object-cover bg-slate-200 dark:bg-slate-700"
                />
                <span
                  title={connected ? 'Connected' : 'Reconnecting'}
                  className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                    connected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {connected ? 'Online' : 'Connecting...'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadContacts()}
              aria-label="Refresh contacts"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loadingContacts ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="p-3 border-b border-slate-100 dark:border-slate-800/80">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contacts..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-slate-300 dark:focus:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {/* Team Group Channel */}
            <button
              type="button"
              onClick={() => setActiveTarget('group')}
              className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                activeTarget === 'group'
                  ? 'bg-slate-100 dark:bg-slate-800/90'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0">
                <Hash className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    Team Group
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-400">
                    {presence.length} online
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {groupMessages.length > 0
                    ? `${groupMessages[groupMessages.length - 1].senderName}: ${
                        groupMessages[groupMessages.length - 1].text
                      }`
                    : 'Shared workspace channel'}
                </p>
              </div>
            </button>

            <div className="px-4 py-2 bg-slate-50/70 dark:bg-slate-900/60 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Direct Messages ({enrichedContacts.length})
            </div>

            {enrichedContacts.length === 0 ? (
              <div className="p-5 text-center space-y-3">
                <Users className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Waiting for a 2nd person
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Open a second browser tab or incognito window and register another account to chat 1-on-1 in real time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyInviteLink()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedInvite ? 'Copied Link!' : 'Copy Sign-Up Link'}</span>
                </button>
              </div>
            ) : (
              enrichedContacts.map((contact) => {
                const isSelected = activeTarget === contact.id;
                const isTyping = Boolean(typingUsers[contact.id]);

                return (
                  <button
                    key={contact.id}
                    type="button"
                    onClick={() => setActiveTarget(contact.id)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={contact.avatarUrl}
                        alt={contact.name}
                        className="w-10 h-10 rounded-full object-cover bg-slate-200 dark:bg-slate-700"
                      />
                      <span
                        className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                          contact.online ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {contact.name}
                        </span>
                        {contact.lastMessage && (
                          <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                            {formatMessageTime(contact.lastMessage.createdAt)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs truncate">
                          {isTyping ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                              typing...
                            </span>
                          ) : contact.lastMessage ? (
                            <span className="text-slate-500 dark:text-slate-400">
                              {contact.lastMessage.senderId === user.id ? 'You: ' : ''}
                              {contact.lastMessage.text}
                            </span>
                          ) : (
                            <span className="text-slate-400">
                              {contact.online ? 'Online · Tap to chat' : 'Tap to start conversation'}
                            </span>
                          )}
                        </p>

                        {contact.unreadCount > 0 && (
                          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-mono tabular-nums font-semibold flex items-center justify-center shrink-0">
                            {contact.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Active Conversation */}
        <section
          className={`flex-1 flex flex-col min-w-0 bg-slate-50/70 dark:bg-slate-950/60 ${
            activeTarget ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeTarget ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <MessageCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Real-Time 2-Person Messaging
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Select a teammate from the left to send direct messages, share files, and see live read receipts.
                </p>
              </div>
            </div>
          ) : activeTarget === 'group' ? (
            <>
              <header className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTarget(null)}
                  className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  aria-label="Back to contacts"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-9 h-9 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0">
                  <Hash className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    Team Group
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {presence.length} members connected
                  </p>
                </div>
              </header>

              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-2.5">
                {groupMessages.length === 0 ? (
                  <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
                    No group messages yet. Say hello to everyone online.
                  </div>
                ) : (
                  groupMessages.map((msg) => {
                    const outgoing = msg.senderId === user.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${outgoing ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm space-y-1 ${
                            outgoing
                              ? 'bg-emerald-700 text-white rounded-br-sm'
                              : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                          }`}
                        >
                          {!outgoing && (
                            <p className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                              {msg.senderName}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                          <p
                            className={`text-[10px] font-mono tabular-nums text-right ${
                              outgoing ? 'text-emerald-100/80' : 'text-slate-400'
                            }`}
                          >
                            {formatMessageTime(msg.timestamp)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={composerText}
                  onChange={(e) => setComposerText(e.target.value)}
                  placeholder="Message Team Group..."
                  className="flex-1 px-3.5 py-2 text-sm rounded-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="submit"
                  disabled={!connected || !composerText.trim()}
                  className="p-2.5 rounded-full bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors shrink-0"
                  aria-label="Send message"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : selectedPeer ? (
            <>
              {/* 1-on-1 Peer Header */}
              <header className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setActiveTarget(null)}
                    className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    aria-label="Back to contacts"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="relative shrink-0">
                    <img
                      src={selectedPeer.avatarUrl}
                      alt={selectedPeer.name}
                      className="w-9 h-9 rounded-full object-cover bg-slate-200 dark:bg-slate-700"
                    />
                    <span
                      className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                        selectedPeer.online
                          ? 'bg-emerald-500'
                          : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {selectedPeer.name}
                    </h2>
                    <p className="text-xs truncate">
                      {typingUsers[selectedPeer.id] ? (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          typing...
                        </span>
                      ) : selectedPeer.online ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Online</span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400 capitalize">
                          Offline · {selectedPeer.role}
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              </header>

              {/* 1-on-1 Message Timeline */}
              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-2">
                {loadingThread && activeMessages.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Loading conversation...
                  </div>
                ) : activeMessages.length === 0 ? (
                  <div className="py-16 text-center space-y-1">
                    <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Start chatting with {selectedPeer.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Messages deliver instantly with live typing status and read receipts.
                    </p>
                  </div>
                ) : (
                  activeMessages.map((msg, idx) => {
                    const outgoing = msg.senderId === user.id;
                    const prevDay =
                      idx > 0 ? formatDayLabel(activeMessages[idx - 1].createdAt) : '';
                    const curDay = formatDayLabel(msg.createdAt);
                    const showDayDivider = curDay !== prevDay;

                    return (
                      <React.Fragment key={msg.id}>
                        {showDayDivider && (
                          <div className="flex justify-center py-2">
                            <span className="px-3 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {curDay}
                            </span>
                          </div>
                        )}

                        <div
                          className={`group flex items-end gap-1.5 ${
                            outgoing ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          {outgoing && (
                            <button
                              type="button"
                              onClick={() =>
                                setReplyTo({
                                  id: msg.id,
                                  senderName: msg.senderName,
                                  text:
                                    msg.text ||
                                    (msg.attachment ? msg.attachment.filename : ''),
                                })
                              }
                              aria-label="Reply to message"
                              className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-opacity"
                            >
                              <Reply className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <div
                            className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-2xs ${
                              outgoing
                                ? 'bg-emerald-700 dark:bg-emerald-800 text-white rounded-br-sm'
                                : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                            }`}
                          >
                            {msg.replyTo && (
                              <div
                                className={`mb-1.5 px-2.5 py-1.5 rounded-lg text-xs border-l-2 ${
                                  outgoing
                                    ? 'bg-emerald-800/70 border-emerald-300 text-emerald-100'
                                    : 'bg-slate-100 dark:bg-slate-900 border-blue-600 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <p className="font-semibold text-[11px]">
                                  {msg.replyTo.senderName}
                                </p>
                                <p className="truncate opacity-90">{msg.replyTo.text}</p>
                              </div>
                            )}

                            {msg.attachment && (
                              <ProtectedAttachment
                                attachment={msg.attachment}
                                outgoing={outgoing}
                              />
                            )}

                            {msg.text && (
                              <p className="whitespace-pre-wrap break-words leading-relaxed">
                                {msg.text}
                              </p>
                            )}

                            <div
                              className={`mt-1 flex items-center justify-end gap-1 text-[10px] font-mono tabular-nums ${
                                outgoing ? 'text-emerald-100/80' : 'text-slate-400'
                              }`}
                            >
                              <span>{formatMessageTime(msg.createdAt)}</span>
                              {outgoing && (
                                <span aria-label={`Status: ${msg.status}`}>
                                  {msg.status === 'read' ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-sky-300" />
                                  ) : msg.status === 'delivered' ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-emerald-100/80" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 text-emerald-100/70" />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>

                          {!outgoing && (
                            <button
                              type="button"
                              onClick={() =>
                                setReplyTo({
                                  id: msg.id,
                                  senderName: msg.senderName,
                                  text:
                                    msg.text ||
                                    (msg.attachment ? msg.attachment.filename : ''),
                                })
                              }
                              aria-label="Reply to message"
                              className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-opacity"
                            >
                              <Reply className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </React.Fragment>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              {/* Composer Area */}
              <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-3 space-y-2">
                {replyTo && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border-l-2 border-emerald-600 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Replying to {replyTo.senderName}
                      </span>
                      <p className="text-slate-600 dark:text-slate-300 truncate">
                        {replyTo.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {pendingAttachment && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {pendingAttachment.filename}
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums shrink-0">
                        {Math.max(1, Math.round(pendingAttachment.sizeBytes / 1024))} KB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form onSubmit={handleSend} className="flex items-center gap-2">
                  <label
                    className="p-2 rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
                    title="Attach image or PDF (Max 5 MB)"
                  >
                    <Paperclip className="w-4 h-4" />
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.pdf"
                      className="sr-only"
                      disabled={uploadingAttachment}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleAttachFile(f);
                      }}
                    />
                  </label>

                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => handleComposerChange(e.target.value)}
                    placeholder={
                      uploadingAttachment
                        ? 'Uploading attachment...'
                        : `Message ${selectedPeer.name}...`
                    }
                    className="flex-1 px-4 py-2 text-sm rounded-full bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />

                  <button
                    type="submit"
                    disabled={
                      sending ||
                      uploadingAttachment ||
                      (!composerText.trim() && !pendingAttachment)
                    }
                    aria-label="Send message"
                    className="p-2.5 rounded-full bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}
