import React, { useState } from 'react';
import { Bot, Gauge, Send, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  meta?: string;
}

const STARTER_PROMPTS = [
  'Help me break down a backend sprint into clear tasks.',
  'How should we prioritize bug fixes vs feature work?',
  'Summarize best practices for organizing team project documentation.',
];

export function AiChatPage() {
  const { apiFetch, rateLimit } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendPrompt = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (clean.length < 2 || sending) return;

    setError(null);
    setSending(true);
    const userMsg: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setTurns((prev) => [...prev, userMsg]);
    setPrompt('');

    try {
      const res = await apiFetch<{
        answer: string;
        provider: string;
        model: string;
      }>('/ai/ask', {
        method: 'POST',
        body: JSON.stringify({ prompt: clean }),
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          meta: `${res.provider} · ${res.model}`,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(prompt);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            AI Assistant
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Powered by free OpenRouter models with request rate limiting.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
          <Gauge className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
          <span>
            {typeof rateLimit.remaining === 'number' && typeof rateLimit.limit === 'number'
              ? `Quota: ${rateLimit.remaining} / ${rateLimit.limit} left`
              : 'Rate Limit Active'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STARTER_PROMPTS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => void sendPrompt(item)}
            disabled={sending}
            className="text-left px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {item}
          </button>
        ))}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col min-h-[380px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[480px]">
          {turns.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
              <Bot className="w-7 h-7 text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Ask a question to get started
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                Requests are routed through the backend AI endpoint with rate limiting applied.
              </p>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`p-4 rounded-xl border ${
                  turn.role === 'user'
                    ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 ml-8'
                    : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 mr-8'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {turn.role === 'user' ? 'You' : 'PulseWorks AI'}
                  </span>
                  {turn.meta && (
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {turn.meta}
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {turn.text}
                </p>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask PulseWorks AI..."
            aria-label="AI prompt"
            className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <button
            type="submit"
            disabled={sending || prompt.trim().length < 2}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{sending ? 'Thinking...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
