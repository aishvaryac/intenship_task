import React, { useCallback, useEffect, useState } from 'react';
import { Database, Gauge, RefreshCw, Shield, Users } from 'lucide-react';
import type { UserDTO, UserRole } from '../../../shared/schemas';
import { useAuth } from '../context/AuthContext';

interface HealthSnapshot {
  server: string;
  mongodb: string;
  mongodbDetail: string;
  cloudinaryConfigured: boolean;
  aiProviders: {
    openrouter: boolean;
    openai: boolean;
  };
  rateLimits: {
    general: { max: number; windowSeconds: number };
    ai: { max: number; windowSeconds: number };
    auth: { max: number; windowSeconds: number };
    upload: { max: number; windowSeconds: number };
  };
  timestamp: string;
}

export function SettingsPage() {
  const { user, apiFetch } = useAuth();
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const h = await apiFetch<HealthSnapshot>('/api/health');
      setHealth(h);
      if (user?.role === 'admin') {
        const uRes = await apiFetch<{ users: UserDTO[] }>('/auth/users');
        setUsers(uRes.users || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch diagnostics');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRoleToggle = async (targetUser: UserDTO) => {
    const nextRole: UserRole = targetUser.role === 'admin' ? 'member' : 'admin';
    try {
      const res = await apiFetch<{ user: UserDTO }>(`/auth/users/${targetUser.id}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      setUsers((prev) => prev.map((u) => (u.id === res.user.id ? res.user : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Workspace Settings & Rate Limits
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Inspect active server protections, database persistence, AI integrations, and user roles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Diagnostics</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && !health ? (
        <div className="h-40 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-pulse" />
      ) : (
        health && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Backend & Storage Connections
                </h2>
              </div>

              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Express API Server</dt>
                  <dd className="font-mono font-medium text-emerald-700 dark:text-emerald-400">
                    {health.server}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">MongoDB Atlas</dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-slate-100 text-right">
                    {health.mongodb} ({health.mongodbDetail})
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Cloudinary HTTPS Uploads</dt>
                  <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">
                    {health.cloudinaryConfigured ? 'Configured' : 'Local Safe Fallback'}
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">OpenRouter / OpenAI</dt>
                  <dd className="font-mono text-slate-900 dark:text-slate-100">
                    {[
                      health.aiProviders.openrouter && 'OpenRouter',
                      health.aiProviders.openai && 'OpenAI',
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Not configured'}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Express Rate-Limit Thresholds
                </h2>
              </div>

              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">General API (/api, /tasks)</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {health.rateLimits.general.max} req / {health.rateLimits.general.windowSeconds}s
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">AI & Vector RAG (/ai, /api/rag/ask)</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {health.rateLimits.ai.max} req / {health.rateLimits.ai.windowSeconds}s
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Auth Login & Register</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {health.rateLimits.auth.max} req / {health.rateLimits.auth.windowSeconds}s
                  </dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">File & PDF Uploads (Max 5 MB)</dt>
                  <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {health.rateLimits.upload.max} req / {health.rateLimits.upload.windowSeconds}s
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        )
      )}

      {user?.role === 'admin' && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Role-Based Access Control (Admin Only)
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Shield className="w-3.5 h-3.5" />
              Admin Privilege Active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 font-medium">User</th>
                  <th className="py-2.5 px-4 font-medium">Email</th>
                  <th className="py-2.5 px-4 font-medium">Role</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b last:border-b-0 border-slate-100 dark:border-slate-800/80"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {u.name}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {u.email}
                    </td>
                    <td className="py-2.5 px-4 capitalize text-slate-900 dark:text-slate-100">
                      {u.role}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {u.id !== user.id ? (
                        <button
                          type="button"
                          onClick={() => void handleRoleToggle(u)}
                          className="px-3 py-1 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Switch to {u.role === 'admin' ? 'Member' : 'Admin'}
                        </button>
                      ) : (
                        <span className="text-slate-400">Current Admin</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
