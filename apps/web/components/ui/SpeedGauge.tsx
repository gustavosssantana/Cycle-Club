"use client";

import { useEffect, useState } from "react";

/**
 * REDESIGN-2.md, pedido extra C.10 (microinteração própria combinando com
 * ciclismo): "um velocímetro/odômetro que sobe nas estatísticas do aluno".
 * Semicírculo com ponteiro que varre até o valor atual ao montar — usa
 * `transition` (não keyframe) porque o ângulo final é dinâmico (depende de
 * `value`/`max`); sob "reduzir movimento" a regra global já deixa a
 * transição quase instantânea, então o ponteiro só "aparece" no lugar
 * certo, sem o movimento de varredura.
 */
export function SpeedGauge({ value, max, label, suffix = "" }: { value: number; max: number; label: string; suffix?: string }) {
  const [montado, setMontado] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setMontado(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const pct = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const anguloFinal = -90 + pct * 180;
  const anguloAtual = montado ? anguloFinal : -90;

  // Arco de fundo (semicírculo) — path fixo, viewBox 120x70.
  const arco = "M10 65 A 50 50 0 0 1 110 65";

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 120 70" className="h-24 w-32">
        <path d={arco} fill="none" stroke="#2a2034" strokeWidth="8" strokeLinecap="round" />
        <path
          d={arco}
          fill="none"
          stroke="#EC0A67"
          strokeWidth="8"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - pct}
          style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.16,1,0.3,1)" }}
        />
        <line
          x1="60"
          y1="65"
          x2="60"
          y2="22"
          stroke="#ECED16"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ transformOrigin: "60px 65px", transform: `rotate(${anguloAtual}deg)`, transition: "transform 900ms cubic-bezier(0.34,1.1,0.4,1)" }}
        />
        <circle cx="60" cy="65" r="4" fill="#ECED16" />
      </svg>
      <p className="-mt-1 text-xl font-bold text-texto">
        {value}
        {suffix}
      </p>
      <p className="text-xs text-texto-suave">{label}</p>
    </div>
  );
}
