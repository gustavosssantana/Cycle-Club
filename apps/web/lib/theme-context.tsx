"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import { useSession } from "./session-context";

export type Tema = "dia" | "noite";

const STORAGE_KEY = "cycle-tema";
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

/**
 * Cookie-espelho do `localStorage`: `app/layout.tsx` (Server Component) lê
 * esse cookie pra já nascer com o `data-theme` certo no HTML do servidor —
 * sem isso, o servidor sempre renderizaria Noite e o cliente corrigiria
 * depois, gerando 1 frame de flash + warning de hidratação.
 */
function salvarCookieTema(tema: Tema): void {
  document.cookie = `cycle-tema=${tema}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax`;
}

interface ThemeState {
  tema: Tema;
  alternarTema: () => void;
}

const ThemeContext = createContext<ThemeState | null>(null);

function lerTemaDoDocumento(): Tema {
  if (typeof document === "undefined") return "noite";
  return document.documentElement.getAttribute("data-theme") === "dia" ? "dia" : "noite";
}

function aplicarTemaNoDocumento(tema: Tema): void {
  if (tema === "dia") {
    document.documentElement.setAttribute("data-theme", "dia");
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

/**
 * REDESIGN-4.md item 2: estado do tema Dia/Noite. O valor visual já foi
 * decidido ANTES do React hidratar (script inline em `app/layout.tsx`, que
 * lê o `localStorage` e marca `data-theme` em `<html>` sincronamente — sem
 * isso, apareceria 1 frame com o tema errado). Este provider só:
 * 1. Sincroniza o estado do React com o que já está no DOM (pro ícone
 *    sol/lua nascer certo).
 * 2. Ao trocar, atualiza DOM + localStorage (todo aparelho) + conta (se
 *    estiver logado).
 * 3. Reconcilia com o tema salvo na conta: só adota o tema DA CONTA se este
 *    aparelho nunca teve uma escolha própria — se a pessoa já trocou aqui
 *    antes, a escolha deste aparelho continua valendo.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [tema, setTemaState] = useState<Tema>("noite");
  const { user } = useSession();

  useEffect(() => {
    setTemaState(lerTemaDoDocumento());
  }, []);

  useEffect(() => {
    if (!user?.temaPreferido) return;
    const jaEscolheuNesteAparelho = typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY);
    if (jaEscolheuNesteAparelho) return;
    aplicarTemaNoDocumento(user.temaPreferido);
    setTemaState(user.temaPreferido);
    salvarCookieTema(user.temaPreferido);
    try {
      window.localStorage.setItem(STORAGE_KEY, user.temaPreferido);
    } catch {
      // Safari modo privado/bloqueio de storage: tudo bem, só não persiste.
    }
  }, [user?.temaPreferido]);

  const alternarTema = useCallback(() => {
    setTemaState((atual) => {
      const novo: Tema = atual === "dia" ? "noite" : "dia";
      aplicarTemaNoDocumento(novo);
      salvarCookieTema(novo);
      try {
        window.localStorage.setItem(STORAGE_KEY, novo);
      } catch {
        // idem acima.
      }
      if (user) {
        api.put("/auth/me/tema", { tema: novo }).catch(() => undefined);
      }
      return novo;
    });
  }, [user]);

  return <ThemeContext.Provider value={{ tema, alternarTema }}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme precisa estar dentro de <ThemeProvider>.");
  return ctx;
}
