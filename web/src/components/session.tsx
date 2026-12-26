"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";

export type Me = {
  id: number;
  name: string;
  email: string;
  role: "buyer" | "seller" | "admin";
  color: string;
  wallet: number;
  headline: string;
  location: string;
};
type Session = {
  me: Me | null;
  ready: boolean;
  refresh: () => Promise<void>;
  demo: (role: Me["role"]) => Promise<void>;
  logout: () => Promise<void>;
};

const Ctx = createContext<Session>({
  me: null,
  ready: false,
  refresh: async () => {},
  demo: async () => {},
  logout: async () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    try {
      setMe((await api<{ user: Me | null }>("/api/me")).user);
    } catch {
      setMe(null);
    } finally {
      setReady(true);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const demo = useCallback(
    async (role: Me["role"]) => {
      await api("/api/auth/demo", { body: { role } });
      await refresh();
    },
    [refresh],
  );
  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setMe(null);
  }, []);
  return <Ctx.Provider value={{ me, ready, refresh, demo, logout }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
