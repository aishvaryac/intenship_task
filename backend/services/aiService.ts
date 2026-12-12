import { env } from '../config/env.ts';
import { sanitizeText, type TaskDTO } from '../../shared/schemas.ts';

export interface AiCompletionResult {
  answer: string;
  provider: 'openrouter' | 'openai' | 'unconfigured' | 'error';
  model: string;
}

const FREE_OPENROUTER_MODELS = [
  'openrouter/free',
  'meta/muse-ember-1.1:free',
  'recursive/flint-v1.1:free',
];

function sanitizeAiOutput(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
}

function extractUpstreamErrorMessage(bodyText: string, status: number): string {
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string }; message?: string };
    const msg = parsed?.error?.message || parsed?.message;
    if (msg) return `HTTP ${status}: ${sanitizeAiOutput(msg).slice(0, 200)}`;
  } catch {
    // ignore JSON parse errors
  }
  return `HTTP ${status}`;
}

export async function generateAiCompletion(
  systemPrompt: string,
  userPrompt: string
): Promise<AiCompletionResult> {
  const safeSystem = sanitizeText(systemPrompt);
  const safeUser = sanitizeText(userPrompt);

  const openrouterKey = (process.env.OPENROUTER_API_KEY || env.openrouterApiKey || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || env.openaiApiKey || '').trim();
  const upstreamErrors: string[] = [];

  if (openrouterKey) {
    const preferred = (process.env.OPENROUTER_MODEL || env.openrouterModel || '').trim();
    const candidates = Array.from(
      new Set([preferred, ...FREE_OPENROUTER_MODELS].filter(Boolean))
    );

    for (const modelSlug of candidates) {
      try {
        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${openrouterKey}`,
            'HTTP-Referer': env.appUrl || 'http://localhost:3000',
            'X-Title': 'PulseWorks AI',
          },
          body: JSON.stringify({
            model: modelSlug,
            messages: [
              { role: 'system', content: safeSystem },
              { role: 'user', content: safeUser },
            ],
            max_tokens: 700,
            temperature: 0.3,
          }),
        });
        if (response.ok) {
          const data = (await response.json()) as {
            model?: string;
            choices?: Array<{ message?: { content?: string } }>;
          };
          const text = data.choices?.[0]?.message?.content;
          if (text && text.trim()) {
            return {
              answer: sanitizeAiOutput(text),
              provider: 'openrouter',
              model: data.model || modelSlug,
            };
          }
        } else {
          const errBody = await response.text().catch(() => '');
          upstreamErrors.push(
            `OpenRouter ${modelSlug} (${extractUpstreamErrorMessage(errBody, response.status)})`
          );
        }
      } catch (err) {
        upstreamErrors.push(
          `OpenRouter ${modelSlug} (${err instanceof Error ? err.message : 'network error'})`
        );
      }
    }
  }

  if (openaiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: safeSystem },
            { role: 'user', content: safeUser },
          ],
          max_tokens: 700,
          temperature: 0.3,
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (text && text.trim()) {
          return {
            answer: sanitizeAiOutput(text),
            provider: 'openai',
            model: 'gpt-4o-mini',
          };
        }
      } else {
        const errBody = await response.text().catch(() => '');
        upstreamErrors.push(`OpenAI (${extractUpstreamErrorMessage(errBody, response.status)})`);
      }
    } catch (err) {
      upstreamErrors.push(
        `OpenAI (${err instanceof Error ? err.message : 'network error'})`
      );
    }
  }

  if (upstreamErrors.length > 0) {
    return {
      answer: `AI provider key is configured, but the upstream request failed: ${upstreamErrors.join(' · ')}.`,
      provider: 'error',
      model: 'unavailable',
    };
  }

  return {
    answer:
      'No AI API key is configured on the server yet. Set OPENROUTER_API_KEY or OPENAI_API_KEY in server environment variables.',
    provider: 'unconfigured',
    model: 'none',
  };
}

export async function summarizeTaskWithAi(task: TaskDTO): Promise<AiCompletionResult> {
  const systemPrompt =
    'You are PulseWorks AI Task Auto-Summarizer. Produce a concise 2-sentence summary followed by 3 short actionable next steps. Use plain text without HTML.';
  const userPrompt = `Task Title: ${task.title}
Category: ${task.category}
Priority: ${task.priority}
Status: ${task.status}
Due Date: ${task.dueDate || 'Not set'}
Description: ${task.description}
Attachments: ${task.attachments.length}`;

  const result = await generateAiCompletion(systemPrompt, userPrompt);
  if (result.provider === 'unconfigured' || result.provider === 'error') {
    return {
      answer: `Summary: "${task.title}" (${task.priority.toUpperCase()} priority in ${task.category}) is currently ${task.status.replace('_', ' ')}. Next steps: 1) Confirm requirements and scope. 2) Review attached files (${task.attachments.length} attached). 3) Move to review once complete.`,
      provider: result.provider,
      model: 'local-summary',
    };
  }
  return result;
}
