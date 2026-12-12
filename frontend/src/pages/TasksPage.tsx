import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Clock,
  FileText,
  Paperclip,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  createTaskSchema,
  type TaskDTO,
  type TaskPriority,
  type TaskStatus,
} from '../../../shared/schemas';
import { AuthPanel } from '../components/AuthPanel';
import { useAuth } from '../context/AuthContext';

interface TasksPageProps {
  createModalOpen: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  done: 'Done',
};

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'text-slate-600 dark:text-slate-400',
  medium: 'text-blue-700 dark:text-blue-400',
  high: 'text-amber-700 dark:text-amber-400',
  critical: 'text-red-700 dark:text-red-400 font-semibold',
};

export function TasksPage({
  createModalOpen,
  onCloseCreateModal,
  onOpenCreateModal,
}: TasksPageProps) {
  const { user, loading: authLoading, apiFetch } = useAuth();
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [adminScopeAll, setAdminScopeAll] = useState(false);

  const [editingTask, setEditingTask] = useState<TaskDTO | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('Engineering');
  const [dueDate, setDueDate] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const qs = adminScopeAll && user.role === 'admin' ? '?scope=all' : '';
      const data = await apiFetch<{ tasks: TaskDTO[] }>(`/tasks/getTask${qs}`);
      setTasks(data.tasks || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks');
    } finally {
      setLoading(false);
    }
  }, [user, adminScopeAll, apiFetch]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  const resetForm = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setStatus('todo');
    setPriority('medium');
    setCategory('Engineering');
    setDueDate('');
    setFormError(null);
  };

  useEffect(() => {
    if (createModalOpen && !editingTask) {
      resetForm();
    }
  }, [createModalOpen, editingTask]);

  const openEditModal = (task: TaskDTO) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setCategory(task.category);
    setDueDate(task.dueDate || '');
    setFormError(null);
    onOpenCreateModal();
  };

  const handleCloseModal = () => {
    resetForm();
    onCloseCreateModal();
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsed = createTaskSchema.safeParse({
      title,
      description,
      status,
      priority,
      category,
      dueDate: dueDate || undefined,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Validation failed');
      return;
    }

    setSaving(true);
    try {
      if (editingTask) {
        const res = await apiFetch<{ task: TaskDTO }>(`/tasks/update/${editingTask.id}`, {
          method: 'PUT',
          body: JSON.stringify(parsed.data),
        });
        setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
      } else {
        const res = await apiFetch<{ task: TaskDTO }>('/tasks/create', {
          method: 'POST',
          body: JSON.stringify(parsed.data),
        });
        setTasks((prev) => [res.task, ...prev]);
      }
      handleCloseModal();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save task');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (task: TaskDTO, nextStatus: TaskStatus) => {
    try {
      const res = await apiFetch<{ task: TaskDTO }>(`/tasks/update/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    try {
      await apiFetch(`/tasks/delete/${taskId}`, { method: 'DELETE' });
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete task');
    }
  };

  const handleSummarizeTask = async (taskId: string) => {
    setSummarizingId(taskId);
    setError(null);
    try {
      const res = await apiFetch<{ task: TaskDTO }>('/ai/summarize', {
        method: 'POST',
        body: JSON.stringify({ taskId }),
      });
      if (res.task) {
        setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI summary failed');
    } finally {
      setSummarizingId(null);
    }
  };

  const handleUploadAttachment = async (taskId: string, file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Attachment exceeds the 5 MB size limit.');
      return;
    }
    setUploadingId(taskId);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ task: TaskDTO }>(`/tasks/${taskId}/upload`, {
        method: 'POST',
        body: formData,
      });
      if (res.task) {
        setTasks((prev) => prev.map((t) => (t.id === res.task.id ? res.task : t)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Attachment upload failed');
    } finally {
      setUploadingId(null);
    }
  };

  const handleSeedStarter = async () => {
    setError(null);
    try {
      const res = await apiFetch<{ tasks: TaskDTO[] }>('/tasks/seed-curriculum', {
        method: 'POST',
      });
      setTasks((prev) => [...res.tasks, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load starter tasks');
    }
  };

  const counts = useMemo(() => {
    return {
      total: tasks.length,
      inProgress: tasks.filter((t) => t.status === 'in_progress').length,
      review: tasks.filter((t) => t.status === 'review').length,
      done: tasks.filter((t) => t.status === 'done').length,
    };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [tasks, search, statusFilter]);

  if (authLoading) {
    return (
      <div className="space-y-4 py-6">
        <div className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
        <div className="h-40 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <div className="max-w-2xl mx-auto text-center space-y-2 pt-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Secure Task & Team Messaging Workspace
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sign in or register to manage tasks, message teammates in real time, upload attachments, and summarize work.
          </p>
        </div>
        <AuthPanel />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Engineering Tasks
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Task records scoped to {user.name} ({user.role}).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => setAdminScopeAll((v) => !v)}
              className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                adminScopeAll
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {adminScopeAll ? 'Viewing All Team Tasks' : 'My Tasks Only'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              resetForm();
              onOpenCreateModal();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Task</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {counts.total}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">In Progress</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
            {counts.inProgress}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">In Review</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            {counts.review}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completed</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {counts.done}
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tasks by title or category..."
            aria-label="Filter tasks"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg overflow-x-auto">
          {(['all', 'todo', 'in_progress', 'review', 'done'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {st === 'all' ? 'All' : STATUS_LABELS[st]}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-600 hover:text-red-800 dark:text-red-300"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-28 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-4">
          <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              {tasks.length === 0 ? 'No tasks in this workspace yet' : 'No matching tasks found'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {tasks.length === 0
                ? 'Create your first task or load starter engineering tasks.'
                : 'Adjust your search query or status filter to view tasks.'}
            </p>
          </div>
          {tasks.length === 0 && (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  onOpenCreateModal();
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap"
              >
                Create First Task
              </button>
              <button
                type="button"
                onClick={() => void handleSeedStarter()}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Load Sprint Tasks
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => (
            <article
              key={task.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(task)}
                    className="text-left font-display text-base font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                  >
                    {task.title}
                  </button>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{task.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`capitalize ${PRIORITY_STYLES[task.priority]}`}>
                      {task.priority} priority
                    </span>
                    {task.dueDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="w-3 h-3" />
                          Due {task.dueDate}
                        </span>
                      </>
                    )}
                    {adminScopeAll && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Owner: {task.ownerName}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label={`Change status for ${task.title}`}
                    value={task.status}
                    onChange={(e) => void handleStatusChange(task, e.target.value as TaskStatus)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Review</option>
                    <option value="done">Done</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => void handleSummarizeTask(task.id)}
                    disabled={summarizingId === task.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>{summarizingId === task.id ? 'Summarizing...' : 'AI Summarize'}</span>
                  </button>

                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer transition-colors whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingId === task.id ? 'Uploading...' : 'Attach'}</span>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.pdf"
                      className="sr-only"
                      disabled={uploadingId === task.id}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleUploadAttachment(task.id, file);
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleDeleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-[75ch]">
                {task.description}
              </p>

              {task.aiSummary && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-start gap-2.5">
                  <Bot className="w-4 h-4 text-blue-700 dark:text-blue-400 mt-0.5 shrink-0" />
                  <div className="space-y-0.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      AI Summary:{' '}
                    </span>
                    <span>{task.aiSummary}</span>
                  </div>
                </div>
              )}

              {task.attachments.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Paperclip className="w-3.5 h-3.5" />
                    Attachments:
                  </span>
                  {task.attachments.map((att) => (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>{att.filename}</span>
                      <span className="text-slate-400 font-mono tabular-nums">
                        ({Math.max(1, Math.round(att.sizeBytes / 1024))} KB · {att.storage})
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2
                id="task-modal-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                {editingTask ? 'Edit Task' : 'Create New Task'}
              </h2>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveTask} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="task-title"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Task Title
                </label>
                <input
                  id="task-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Implement rate-limited OpenRouter AI endpoint"
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="task-description"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Description
                </label>
                <textarea
                  id="task-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe scope, acceptance criteria, and security checks..."
                  required
                  className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="task-priority"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Priority
                  </label>
                  <select
                    id="task-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="task-status"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Status
                  </label>
                  <select
                    id="task-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="review">Review</option>
                    <option value="done">Done</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="task-category"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Category
                  </label>
                  <input
                    id="task-category"
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Backend Security"
                    required
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="task-due"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Due Date
                  </label>
                  <input
                    id="task-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
