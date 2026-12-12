import React, { useEffect, useState } from 'react';
import { Activity, MessageSquare, Send, Shield, Users } from 'lucide-react';
import type { AuditLogDTO } from '../../../shared/schemas';
import { AuthPanel } from '../components/AuthPanel';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export function LiveFeedPage() {
  const { user, apiFetch } = useAuth();
  const { connected, socketId, events, messages, presence, socketError, sendChatMessage } =
    useSocket();
  const [chatInput, setChatInput] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ logs: AuditLogDTO[] }>('/api/audit')
      .then((res) => setAuditLogs(res.logs || []))
      .catch(() => undefined);
  }, [user, apiFetch, events.length]);

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendChatMessage(chatInput.trim());
    setChatInput('');
  };

  if (!user) {
    return <AuthPanel />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Live Workspace Feed & Audit Logs
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Real-time Socket.IO event stream, team notification channel, and audit log history.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono shrink-0">
          <span
            className={`w-2 h-2 rounded-full ${
              connected ? 'bg-emerald-600' : 'bg-amber-600'
            }`}
          />
          <span>{connected ? `Socket Connected (${socketId?.slice(0, 8)})` : 'Reconnecting'}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[380px]">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Team Notification Channel
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <Users className="w-3.5 h-3.5" />
              {presence.length} online
            </span>
          </div>

          <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[360px]">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                No channel messages yet. Send a live update below.
              </p>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {msg.senderName} · <span className="capitalize font-normal text-slate-500">{msg.senderRole}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">{msg.text}</p>
                </div>
              ))
            )}
          </div>

          {socketError && (
            <p className="px-4 py-2 text-xs text-red-600 dark:text-red-400">{socketError}</p>
          )}

          <form
            onSubmit={handleSendChat}
            className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Broadcast a message to connected team members..."
              className="flex-1 px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!connected || !chatInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </section>

        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Activity className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Live Activity Feed
            </h2>
          </div>
          <div className="p-4 space-y-2.5 overflow-y-auto max-h-[380px]">
            {events.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                Create, update, or summarize a task to see live events here.
              </p>
            ) : (
              events.map((evt) => (
                <div
                  key={evt.id}
                  className="py-2 border-b last:border-b-0 border-slate-100 dark:border-slate-800 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {evt.actorName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">{evt.summary}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Security & Audit Log
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {auditLogs.length} events
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Target</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-slate-500">
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                auditLogs.slice(0, 25).map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b last:border-b-0 border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {entry.action}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                      {entry.actorEmail} ({entry.actorRole})
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-500 dark:text-slate-400">
                      {entry.target}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
