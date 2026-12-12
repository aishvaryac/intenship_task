import { PDFParse } from 'pdf-parse';
import { env } from '../config/env.ts';
import { isMongoConnected } from '../config/db.ts';
import { PdfChunkModel } from '../models/index.ts';
import { generateAiCompletion } from './aiService.ts';
import {
  getPdfChunksForOwner,
  getPdfDocumentForOwner,
  savePdfDocumentWithChunks,
} from './store.ts';
import type { PdfDocumentDTO } from '../../shared/schemas.ts';

export function splitTextIntoChunks(text: string, chunkSize = 550, overlap = 100): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(start + chunkSize, clean.length);
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks.filter((c) => c.length > 20).slice(0, 80);
}

async function fetchOpenAiEmbeddings(texts: string[]): Promise<number[][] | null> {
  if (!env.openaiApiKey || texts.length === 0) return null;
  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.openaiApiKey}`,
      },
      body: JSON.stringify({
        model: env.openaiEmbeddingModel,
        input: texts,
        dimensions: env.openaiEmbeddingDimensions,
      }),
    });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      data?: Array<{ embedding: number[]; index: number }>;
    };
    if (!json.data || json.data.length !== texts.length) return null;
    return json.data
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding);
  } catch {
    return null;
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function lexicalScore(query: string, chunk: string): number {
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
  if (tokens.length === 0) return 0;
  const lower = chunk.toLowerCase();
  let matches = 0;
  for (const tok of tokens) {
    if (lower.includes(tok)) matches += 1;
  }
  return matches / tokens.length;
}

export async function ingestPdfDocument(input: {
  buffer: Buffer;
  filename: string;
  sizeBytes: number;
  title: string;
  ownerId: string;
}): Promise<PdfDocumentDTO> {
  let extractedText = '';
  try {
    const parser = new PDFParse({ data: input.buffer });
    const parsed = await parser.getText();
    extractedText = parsed.text || '';
    await parser.destroy();
  } catch {
    throw new Error(
      'Unable to extract text from PDF. If scanned or corrupted, re-save via Print to PDF.'
    );
  }

  const textChunks = splitTextIntoChunks(extractedText);
  if (textChunks.length === 0) {
    throw new Error('No selectable text was found inside this PDF document.');
  }

  const embeddings = await fetchOpenAiEmbeddings(textChunks);
  const embeddingMode: 'openai' | 'lexical' = embeddings ? 'openai' : 'lexical';

  return savePdfDocumentWithChunks({
    title: input.title,
    filename: input.filename,
    sizeBytes: input.sizeBytes,
    embeddingMode,
    ownerId: input.ownerId,
    chunks: textChunks.map((content, idx) => ({
      chunkIndex: idx,
      content,
      embedding: embeddings ? embeddings[idx] : [],
    })),
  });
}

export async function answerPdfQuestion(input: {
  documentId: string;
  ownerId: string;
  question: string;
}): Promise<{
  answer: string;
  citations: Array<{ chunkIndex: number; excerpt: string; score: number }>;
  retrievalMode: string;
  provider: string;
}> {
  const doc = await getPdfDocumentForOwner(input.documentId, input.ownerId);
  if (!doc) {
    throw new Error('Document not found or access denied for current tenant');
  }

  let ranked: Array<{ chunkIndex: number; content: string; score: number }> = [];
  let retrievalMode = 'lexical-fallback';

  const queryEmbeddingResult =
    doc.embeddingMode === 'openai' ? await fetchOpenAiEmbeddings([input.question]) : null;
  const queryVector = queryEmbeddingResult?.[0] || null;

  if (isMongoConnected() && queryVector) {
    try {
      const vectorResults = await PdfChunkModel.aggregate([
        {
          $vectorSearch: {
            index: 'pdf_vector_index',
            path: 'embedding',
            queryVector,
            numCandidates: 40,
            limit: 4,
            filter: {
              documentId: input.documentId,
              ownerId: input.ownerId,
            },
          },
        },
        {
          $project: {
            chunkIndex: 1,
            content: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);
      if (vectorResults.length > 0) {
        ranked = vectorResults;
        retrievalMode = 'mongodb-atlas-vector-search';
      }
    } catch {
      // Atlas index may not yet exist; fall through to in-process tenant-filtered cosine search
    }
  }

  if (ranked.length === 0) {
    const ownerChunks = await getPdfChunksForOwner(input.documentId, input.ownerId);
    if (queryVector && ownerChunks.some((c) => c.embedding.length === queryVector.length)) {
      retrievalMode = 'openai-cosine-tenant-filtered';
      ranked = ownerChunks
        .map((c) => ({
          chunkIndex: c.chunkIndex,
          content: c.content,
          score: cosineSimilarity(queryVector, c.embedding),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 4);
    } else {
      ranked = ownerChunks
        .map((c) => ({
          chunkIndex: c.chunkIndex,
          content: c.content,
          score: lexicalScore(input.question, c.content),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 4);
    }
  }

  const contextText = ranked
    .map((r) => `[Chunk ${r.chunkIndex + 1}] ${r.content}`)
    .join('\n\n');

  const completion = await generateAiCompletion(
    'You are a strict document QA assistant. Answer ONLY from the provided tenant-scoped document excerpts. Cite chunk numbers like [Chunk 1]. If the answer is not in the excerpts, state that clearly.',
    `Document Title: ${doc.title}\n\nExcerpts:\n${contextText}\n\nQuestion: ${input.question}`
  );

  const answer =
    completion.provider === 'unconfigured' || completion.provider === 'error'
      ? `Top matching excerpt from "${doc.title}" ([Chunk ${(ranked[0]?.chunkIndex ?? 0) + 1}]): ${ranked[0]?.content || 'No matching text found.'}`
      : completion.answer;

  return {
    answer,
    citations: ranked.map((r) => ({
      chunkIndex: r.chunkIndex + 1,
      excerpt: r.content.slice(0, 220) + (r.content.length > 220 ? '...' : ''),
      score: Number(r.score.toFixed(3)),
    })),
    retrievalMode,
    provider: completion.provider,
  };
}
