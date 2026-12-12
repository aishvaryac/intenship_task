import React, { useState } from 'react';
import { Radio, Send, CheckCircle2 } from 'lucide-react';
import { useSocket } from '../context/SocketContext';

export function AboutPage() {
  const { connected, socketId, lastAboutAck, sendAboutPing } = useSocket();
  const [message, setMessage] = useState('Hello Server!');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendAboutPing(message || 'Hello Server!');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          About PulseWorks AI
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Full-stack task management, 1-on-1 team messaging, document Q&A, and real-time workspace updates.
        </p>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Live Server Connection
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-600 dark:text-slate-400">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-emerald-600' : 'bg-amber-600'}`} />
            {connected ? `Connected · ${socketId}` : 'Connecting...'}
          </span>
        </div>

        <form onSubmit={handleSend} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Hello Server!"
            aria-label="Socket test message"
            className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!connected}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Message to Server</span>
          </button>
        </form>

        {lastAboutAck && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Server Acknowledgement Received</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-slate-700 dark:text-slate-300">
              <div>Socket ID: {lastAboutAck.socketId}</div>
              <div>Echoed: {lastAboutAck.echoedMessage}</div>
              <div>Timestamp: {new Date(lastAboutAck.serverTimestamp).toLocaleTimeString()}</div>
              <div>Session: {lastAboutAck.authenticatedUser || 'Guest'}</div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
