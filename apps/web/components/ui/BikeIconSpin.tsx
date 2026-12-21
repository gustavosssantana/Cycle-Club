/**
 * REDESIGN-4.md item 4: Gustavo não gostou da bike INTEIRA girando
 * ("redemoinho") ao selecionar uma bike no mapa da sala — pediu só as rodas
 * girando em torno do próprio eixo, mais um efeito de "acender". O ícone
 * `Bike` do lucide-react é um grupo só (não dá pra isolar só as rodas), então
 * este componente reconstrói a mesma geometria (mesmo viewBox 24x24, mesmos
 * círculos/path do lucide — ver node_modules/lucide-react/.../icons/bike.js)
 * com cada roda no seu próprio `<g>`, pra girar cada uma isolada em torno do
 * seu eixo. Raios dentro da roda (o lucide não tem) tornam a rotação
 * perceptível — uma roda lisa girando pareceria parada.
 */
export function BikeIconSpin({ className, spinning }: { className?: string; spinning?: boolean }) {
  const rodas = [
    { cx: 18.5, cy: 17.5 },
    { cx: 5.5, cy: 17.5 },
  ];
  const r = 3.5;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {rodas.map((roda, i) => (
        <g
          key={i}
          className={spinning ? "motion-safe:animate-wheel-spin" : undefined}
          style={{
            transformOrigin: `${roda.cx}px ${roda.cy}px`,
            filter: spinning ? "drop-shadow(0 0 3px currentColor)" : undefined,
          }}
        >
          <circle cx={roda.cx} cy={roda.cy} r={r} />
          <line x1={roda.cx - r} y1={roda.cy} x2={roda.cx + r} y2={roda.cy} strokeWidth="1.3" opacity="0.8" />
          <line x1={roda.cx} y1={roda.cy - r} x2={roda.cx} y2={roda.cy + r} strokeWidth="1.3" opacity="0.8" />
        </g>
      ))}
      <circle cx="15" cy="5" r="1" />
      <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
    </svg>
  );
}
