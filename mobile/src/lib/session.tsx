import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, loadToken, saveToken } from './api';
import type { User } from './data';

type Ctx = {
  ready: boolean;
  user: User | null;
  demo: (role: 'buyer' | 'seller' | 'admin') => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  toast: string | null;
  say: (msg: string) => void;
};

const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((msg: string) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api<{ user: User | null }>('/api/me');
      setUser(user);
    } catch {
      // keep whatever we had; offline is shown by each screen
    }
  }, []);

  useEffect(() => {
    (async () => {
      const t = await loadToken();
      if (t) await refresh();
      setReady(true);
    })();
  }, [refresh]);

  const finish = useCallback(
    async (token: string) => {
      await saveToken(token);
      const { user } = await api<{ user: User | null }>('/api/me');
      setUser(user);
      if (user) say(`Signed in as ${user.name.split(' ')[0]}`);
    },
    [say],
  );

  const demo = useCallback(
    async (role: 'buyer' | 'seller' | 'admin') => {
      const { token } = await api<{ token: string }>('/api/auth/demo', { body: { role } });
      await finish(token);
    },
    [finish],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const { token } = await api<{ token: string }>('/api/auth/login', { body: { email, password } });
      await finish(token);
    },
    [finish],
  );

  const logout = useCallback(async () => {
    await saveToken(null);
    setUser(null);
    say('Signed out');
  }, [say]);

  return (
    <SessionCtx.Provider value={{ ready, user, demo, login, logout, refresh, toast, say }}>
      {children}
    </SessionCtx.Provider>
  );
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useSession outside SessionProvider');
  return c;
}
