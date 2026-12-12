import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserDTO } from '../../../shared/schemas';

export interface RateLimitSnapshot {
  remaining?: number;
  limit?: number;
  resetSeconds?: number;
  lastEndpoint?: string;
}

interface AuthContextValue {
  user: UserDTO | null;
  token: string | null;
  loading: boolean;
  hasAdmin: boolean;
  rateLimit: RateLimitSnapshot;
  apiFetch: <T = unknown>(url: string, options?: RequestInit) => Promise<T>;
  login: (email: string, password: string) => Promise<UserDTO>;
  register: (name: string, email: string, password: string) => Promise<UserDTO>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [rateLimit, setRateLimit] = useState<RateLimitSnapshot>({});

  const apiFetch = useCallback(
    async <T = unknown>(url: string, options: RequestInit = {}): Promise<T> => {
      const headers = new Headers(options.headers || {});
      headers.set('X-Requested-With', 'PulseWorks-Client');
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(url, {
        ...options,
        headers,
        credentials: 'include',
      });

      const rlHeader = res.headers.get('ratelimit');
      if (rlHeader) {
        const remMatch = rlHeader.match(/remaining=(\d+)/);
        const limMatch = rlHeader.match(/limit=(\d+)/);
        const resetMatch = rlHeader.match(/reset=(\d+)/);
        setRateLimit({
          remaining: remMatch ? Number(remMatch[1]) : undefined,
          limit: limMatch ? Number(limMatch[1]) : undefined,
          resetSeconds: resetMatch ? Number(resetMatch[1]) : undefined,
          lastEndpoint: url,
        });
      }

      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
      } & T;

      if (!res.ok) {
        throw new Error(data.message || `Request failed (${res.status})`);
      }

      return data;
    },
    [token]
  );

  const refreshSession = useCallback(async () => {
    try {
      const bootstrap = await fetch('/auth/bootstrap-status', { credentials: 'include' });
      if (bootstrap.ok) {
        const bJson = (await bootstrap.json()) as { hasAdmin?: boolean };
        setHasAdmin(Boolean(bJson.hasAdmin));
      }

      const headers: Record<string, string> = {
        'X-Requested-With': 'PulseWorks-Client',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/auth/current', {
        credentials: 'include',
        headers,
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: UserDTO };
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string): Promise<UserDTO> => {
    const res = await fetch('/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PulseWorks-Client',
      },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as {
      success?: boolean;
      message?: string;
      user?: UserDTO;
      token?: string;
    };
    if (!res.ok || !data.user) {
      throw new Error(data.message || 'Sign in failed');
    }
    setUser(data.user);
    setToken(data.token || null);
    setHasAdmin(true);
    return data.user;
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<UserDTO> => {
      const res = await fetch('/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PulseWorks-Client',
        },
        credentials: 'include',
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        message?: string;
        user?: UserDTO;
        token?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.message || 'Registration failed');
      }
      setUser(data.user);
      setToken(data.token || null);
      if (data.user.role === 'admin') {
        setHasAdmin(true);
      }
      return data.user;
    },
    []
  );

  const logout = useCallback(async () => {
    await fetch('/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'PulseWorks-Client' },
      credentials: 'include',
    }).catch(() => undefined);
    setUser(null);
    setToken(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        hasAdmin,
        rateLimit,
        apiFetch,
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
