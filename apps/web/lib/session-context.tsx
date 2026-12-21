"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, ApiError } from "./api";

export interface SessionUser {
  role: "ALUNO" | "PROFESSOR" | "ADMIN" | "FINANCEIRO";
  nome: string;
  email: string;
  /** REDESIGN-4.md item 2: tema salvo na conta — null se nunca escolheu. */
  temaPreferido?: "dia" | "noite" | null;
}

interface SessionState {
  user: SessionUser | null;
  loading: boolean;
  reload: () => void;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(() => {
    setLoading(true);
    api
      .get<SessionUser>("/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  async function logout() {
    await api.post("/auth/logout").catch(() => undefined);
    setUser(null);
  }

  return <SessionContext.Provider value={{ user, loading, reload, logout }}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession precisa estar dentro de <SessionProvider>.");
  return ctx;
}

export { ApiError };
