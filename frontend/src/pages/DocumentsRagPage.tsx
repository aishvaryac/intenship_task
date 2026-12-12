import React, { useCallback, useEffect, useState } from 'react';
import { FileText, Search, Shield, Trash2, Upload, AlertCircle } from 'lucide-react';
import type { PdfDocumentDTO } from '../../../shared/schemas';
import { AuthPanel } from '../components/AuthPanel';
import { useAuth } from '../context/AuthContext';

interface Citation {
  chunkIndex: number;
  excerpt: string;
  score: number;
}

export function DocumentsRagPage() {
  const { user, apiFetch } = useAuth();
  const [docs, setDocs] = useState<PdfDocumentDTO[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [retrievalMode, setRetrievalMode] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const loadDocuments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ documents: PdfDocumentDTO[] }>('/api/rag/documents');
      const list = res.documents || [];
      setDocs(list);
      if (list.length > 0 && !selectedDocId) {
        setSelectedDocId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load documents');
    } finally {
      setLoading(false);
    }
  }, [user, apiFetch, selectedDocId]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handlePdfUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('PDF exceeds the 5 MB upload limit.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (docTitle.trim()) {
        formData.append('title', docTitle.trim());
      }
      const res = await apiFetch<{ document: PdfDocumentDTO }>('/api/rag/upload', {
        method: 'POST',
        body: formData,
      });
      setDocs((prev) => [res.document, ...prev]);
      setSelectedDocId(res.document.id);
      setDocTitle('');
      setAnswer(null);
      setCitations([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    try {
      await apiFetch(`/api/rag/documents/${id}`, { method: 'DELETE' });
      setDocs((prev) => prev.filter((d) => d.id !== id));
      if (selectedDocId === id) {
        setSelectedDocId('');
        setAnswer(null);
        setCitations([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete document');
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDocId || question.trim().length < 3) return;
    setError(null);
    setAsking(true);
    try {
      const res = await apiFetch<{
        answer: string;
        citations: Citation[];
        retrievalMode: string;
      }>('/api/rag/ask', {
        method: 'POST',
        body: JSON.stringify({
          documentId: selectedDocId,
          question: question.trim(),
        }),
      });
      setAnswer(res.answer);
      setCitations(res.citations || []);
      setRetrievalMode(res.retrievalMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document query failed');
    } finally {
      setAsking(false);
    }
  };

  if (!user) {
    return <AuthPanel />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Document Q&A
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Upload PDFs and ask grounded questions scoped strictly to your account.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          <span>Tenant Scope: {user.email}</span>
        </div>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Indexed PDF Documents
          </h2>

          <div className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Optional document title..."
              className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />
            <label className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Extracting & Embedding PDF...' : 'Upload PDF (Max 5 MB)'}</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="sr-only"
                disabled={uploading}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  void handlePdfUpload(f);
                }}
              />
            </label>
          </div>

          {loading ? (
            <div className="h-32 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
          ) : docs.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              No PDFs indexed yet. Upload a selectable-text PDF to ask questions.
            </p>
          ) : (
            <div className="space-y-2">
              {docs.map((doc) => {
                const active = doc.id === selectedDocId;
                return (
                  <div
                    key={doc.id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-lg border transition-colors ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDocId(doc.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 shrink-0" />
                        <span className="text-sm font-medium truncate">{doc.title}</span>
                      </div>
                      <p
                        className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                          active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {doc.chunkCount} chunks · {doc.embeddingMode} ·{' '}
                        {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDoc(doc.id)}
                      aria-label={`Delete ${doc.title}`}
                      className="p-1.5 rounded-md opacity-70 hover:opacity-100 hover:text-red-500 shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Ask Questions on Attachment Documents
            </h2>
            {retrievalMode && (
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {retrievalMode}
              </span>
            )}
          </div>

          <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                selectedDocId
                  ? 'Ask a question grounded in the selected PDF...'
                  : 'Select or upload a PDF first...'
              }
              disabled={!selectedDocId || asking}
              className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={!selectedDocId || asking || question.trim().length < 3}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{asking ? 'Searching...' : 'Ask Document'}</span>
            </button>
          </form>

          {answer ? (
            <div className="space-y-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Grounded Answer
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {answer}
                </p>
              </div>

              {citations.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Retrieved Chunks
                  </p>
                  <div className="space-y-2">
                    {citations.map((c) => (
                      <div
                        key={c.chunkIndex}
                        className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-mono text-slate-500 dark:text-slate-400">
                          <span>Chunk {c.chunkIndex}</span>
                          <span className="tabular-nums">Similarity: {c.score}</span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {c.excerpt}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a PDF document and ask a question to retrieve matching excerpts.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
