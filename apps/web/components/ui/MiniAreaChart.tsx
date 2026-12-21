"use client";

/**
 * REDESIGN-2.md item 5: "gráfico 'Receita – últimos 7 dias' com área em
 * degradê magenta e total. Gráfico em SVG próprio, leve (sem biblioteca
 * pesada)" — o painel de gestão já usa bastante peso de página; em vez de
 * carregar o Recharts (usado em telas de relatório mais pesadas) só pra
 * este cartão, desenha a própria linha/área com um `<path>` de SVG.
 *
 * `pathLength="1"` deixa o `strokeDasharray`/`strokeDashoffset` sempre de
 * 0 a 1, então a animação "o traço se desenha" (`animate-draw-line`) não
 * depende do tamanho real do path. Pedido extra C.8: "ponto pulsando no
 * último dia".
 */
export function MiniAreaChart({
  pontos,
  width = 400,
  height = 140,
}: {
  pontos: Array<{ label: string; valor: number }>;
  width?: number;
  height?: number;
}) {
  if (pontos.length < 2) return null;
  const max = Math.max(1, ...pontos.map((p) => p.valor));
  const min = Math.min(0, ...pontos.map((p) => p.valor));
  const range = Math.max(1, max - min);
  const padX = 8;
  const padY = 10;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const coords = pontos.map((p, i) => {
    const x = padX + (i / (pontos.length - 1)) * innerW;
    const y = padY + innerH - ((p.valor - min) / range) * innerH;
    return { x, y, ...p };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="h-36 w-full overflow-visible sm:h-40" role="img" aria-label={`Receita dos últimos ${pontos.length} dias, de ${pontos[0].label} a ${pontos[pontos.length - 1].label}`}>
      <defs>
        <linearGradient id="receitaArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EC0A67" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#EC0A67" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#receitaArea)" />
      <path
        d={linePath}
        fill="none"
        stroke="#EC0A67"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={1}
        strokeDasharray={1}
        className="animate-draw-line"
      />
      {/* ponto pulsando no último dia (pedido extra C.8) */}
      <circle cx={last.x} cy={last.y} r="7" fill="#EC0A67" opacity="0.35" className="motion-safe:animate-dot-pulse" style={{ transformOrigin: `${last.x}px ${last.y}px` }} />
      <circle cx={last.x} cy={last.y} r="3.5" fill="#EC0A67" />
      {coords.map((c, i) => (
        <text key={i} x={c.x} y={height - 1} textAnchor="middle" fontSize="9" fill="#ada4bc">
          {c.label}
        </text>
      ))}
    </svg>
  );
}
