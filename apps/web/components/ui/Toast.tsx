"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import clsx from "clsx";
import { CheckCircle2, Info, XCircle } from "lucide-react";

type ToastTone = "sucesso" | "erro" | "info";
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_ICON: Record<ToastTone, typeof CheckCircle2> = {
  sucesso: CheckCircle2,
  erro: XCircle,
  info: Info,
};

const TONE_CLASSES: Record<ToastTone, string> = {
  sucesso: "border-sucesso/30 bg-sucesso/10 text-sucesso",
  erro: "border-perigo/30 bg-perigo/10 text-perigo",
  info: "border-borda bg-raised text-texto",
};

const DURATION_MS = 4000;

/**
 * MELHORIAS.md Fase 3: confirmação padronizada de ação (reservar, cancelar,
 * comprar, aplicar cupom...) em vez de cada tela inventar o próprio aviso.
 * Sem biblioteca — contexto + CSS puro (mesma ideia do `Alert`/`Badge`, só
 * que flutuante e temporário).
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (message: string, tone: ToastTone = "sucesso") => {
      const id = nextId.current++;
      setItems((prev) => [...prev, { id, message, tone }]);
      setTimeout(() => dismiss(id), DURATION_MS);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {/* bottom-20 pra não ficar embaixo da navegação inferior do celular (BottomNav, z-20, ~64px) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((item) => {
          const Icon = TONE_ICON[item.tone];
          return (
            <div
              key={item.id}
              role="status"
              className={clsx(
                "toast-enter pointer-events-auto flex max-w-sm items-center gap-2 rounded-control border px-4 py-3 text-sm font-medium shadow-lg",
                TONE_CLASSES[item.tone],
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {item.message}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast precisa estar dentro de <ToastProvider>.");
  return ctx;
}
