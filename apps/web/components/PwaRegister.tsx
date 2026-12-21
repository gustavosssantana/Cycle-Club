"use client";

import { useEffect } from "react";

/** MELHORIAS.md Fase 6: registra o service worker (só arquivos estáticos — ver `public/sw.js`). */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.warn("[pwa] Falha ao registrar o service worker:", err);
    });
  }, []);

  return null;
}
