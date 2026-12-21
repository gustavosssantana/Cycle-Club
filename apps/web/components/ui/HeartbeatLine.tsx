/**
 * REDESIGN-2.md, pedido extra C.10 (microinteração própria, combinando com
 * saúde/bem-estar): "batimento cardíaco em linha neon" — decorativo, para
 * a avaliação física. Base do traço sempre visível (fraca), com um
 * segmento de luz passando por cima em loop (`pathLength="1"` + dasharray
 * pequeno + offset animado, mesma técnica do `MiniAreaChart`).
 */
export function HeartbeatLine({ className }: { className?: string }) {
  const d = "M0 30 H40 L48 10 L56 50 L64 18 L72 30 H100 L108 8 L116 52 L124 30 H164 L172 14 L180 46 L188 24 L196 30 H240";
  return (
    <svg viewBox="0 0 240 60" className={className} preserveAspectRatio="none" aria-hidden>
      <path d={d} fill="none" stroke="#EC0A67" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.22" />
      <path
        d={d}
        fill="none"
        stroke="#EC0A67"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray="0.12 1.2"
        className="motion-safe:animate-ekg-sweep"
        style={{ filter: "drop-shadow(0 0 4px rgba(236,10,103,0.8))" }}
      />
    </svg>
  );
}
