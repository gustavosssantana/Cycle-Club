import type { CSSProperties } from "react";

/**
 * REDESIGN.md: "tela de sucesso com confete leve em magenta e amarelo (uma
 * vez, curto)". Só `transform`/`opacity` (variáveis CSS alimentam a
 * keyframe `confetti-fall`) — nada de canvas/biblioteca, ~1.1KB de JSX.
 *
 * `formato="raio"` (REDESIGN-2.md, pedido extra C.10: "confete em forma de
 * raio ao bater uma conquista") troca os quadradinhos por um raio/zap
 * pequeno — mesma física de queda, só a peça muda.
 */
export function Confetti({ pieces = 18, formato = "quadrado" }: { pieces?: number; formato?: "quadrado" | "raio" }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: pieces }, (_, i) => {
        const angulo = (i / pieces) * Math.PI * 2;
        const distancia = 50 + (i % 3) * 18;
        const x = Math.round(Math.cos(angulo) * distancia);
        const cor = i % 2 === 0 ? "#EC0A67" : "#ECED16";
        const estilo: CSSProperties & Record<"--confetti-x" | "--confetti-r", string> = {
          left: `${50 + (i % 5) * 2 - 4}%`,
          top: "38%",
          "--confetti-x": `${x}px`,
          "--confetti-r": `${(i % 2 ? 1 : -1) * (180 + i * 8)}deg`,
          animationDelay: `${(i % 6) * 25}ms`,
        };
        if (formato === "raio") {
          return (
            <svg
              key={i}
              viewBox="0 0 24 24"
              className="absolute h-3 w-3 motion-safe:animate-confetti-fall"
              style={estilo}
              fill={cor}
            >
              <path d="M13 2 4 14h6l-1 8 9-12h-6z" />
            </svg>
          );
        }
        return <span key={i} className="absolute h-2 w-2 rounded-sm motion-safe:animate-confetti-fall" style={{ ...estilo, backgroundColor: cor }} />;
      })}
    </div>
  );
}
