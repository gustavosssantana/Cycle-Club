"use client";

import { useEffect, useState } from "react";

/**
 * REDESIGN.md: "o total '9 AULAS' conta de 0 até o valor", "KPIs contam até
 * o valor". Conta com `requestAnimationFrame` (não setInterval, pra não
 * acumular atraso) e pula direto pro valor final quando o sistema pede
 * menos movimento — `prefers-reduced-motion` só desliga CSS, não laços de
 * JS, então esta checagem é manual aqui.
 */
export function useCountUp(target: number, durationMs = 700): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const prefersReduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || target === 0) {
      setValue(target);
      return;
    }

    let raf: number;
    const start = performance.now();
    function tick(now: number) {
      const progresso = Math.min(1, (now - start) / durationMs);
      const suavizado = 1 - Math.pow(1 - progresso, 3); // ease-out cubic
      setValue(Math.round(target * suavizado));
      if (progresso < 1) raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}
