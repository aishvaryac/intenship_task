import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TaskDTO } from '../../../shared/schemas';
import { AuthPanel } from '../components/AuthPanel';
import { useAuth } from '../context/AuthContext';

export function AnalyticsPage() {
  const { user, apiFetch } = useAuth();
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    apiFetch<{ tasks: TaskDTO[] }>('/tasks/getTask')
      .then((res) => setTasks(res.tasks || []))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [user, apiFetch]);

  const statusData = useMemo(() => {
    const map = { todo: 0, in_progress: 0, review: 0, done: 0 };
    for (const t of tasks) map[t.status] += 1;
    return [
      { name: 'To Do', count: map.todo },
      { name: 'In Progress', count: map.in_progress },
      { name: 'Review', count: map.review },
      { name: 'Done', count: map.done },
    ];
  }, [tasks]);

  const priorityData = useMemo(() => {
    const map = { low: 0, medium: 0, high: 0, critical: 0 };
    for (const t of tasks) map[t.priority] += 1;
    return [
      { name: 'Low', count: map.low },
      { name: 'Medium', count: map.medium },
      { name: 'High', count: map.high },
      { name: 'Critical', count: map.critical },
    ];
  }, [tasks]);

  const metrics = useMemo(() => {
    const total = tasks.length;
    const summarized = tasks.filter((t) => Boolean(t.aiSummary)).length;
    const withFiles = tasks.filter((t) => t.attachments.length > 0).length;
    const completed = tasks.filter((t) => t.status === 'done').length;
    return {
      total,
      summarized,
      withFiles,
      completionPct: total ? Math.round((completed / total) * 100) : 0,
    };
  }, [tasks]);

  if (!user) {
    return <AuthPanel />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Workspace Analytics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Task completion, priority distribution, and attachment coverage.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.total}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Completion Rate</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.completionPct}%
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">AI Summarized</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.summarized} / {metrics.total}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tasks with Files</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.withFiles}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Tasks by Status
          </h2>
          {loading ? (
            <div className="h-56 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1d4ed8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Tasks by Priority
          </h2>
          {loading ? (
            <div className="h-56 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0f172a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
