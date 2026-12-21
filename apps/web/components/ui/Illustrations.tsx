import clsx from "clsx";

/**
 * REDESIGN-2.md, pedido extra B: "ilustrações próprias em SVG de ciclista
 * pedalando numa bike indoor (silhueta estilizada, traço neon magenta e
 * amarelo, com glow), sem foto de banco de imagens e sem pessoa real."
 * Substitui `/images/strength.png` (halteres, nada a ver com o estúdio) e
 * `/images/cycling.png` (ciclista profissional real de uma equipe de
 * verdade — não podemos usar imagem de pessoa real/marca de terceiro).
 *
 * Todas as peças animadas usam só `transform`/`opacity`, com `motion-safe:`
 * (a pedalada "parada" num frame intermediário, sob "reduzir movimento",
 * ficaria estranha — melhor sumir a animação inteira e manter só o traço
 * estático, pedido C do Gustavo).
 */

const GLOW = { filter: "drop-shadow(0 0 6px rgba(236,10,103,0.55))" };
const GLOW_YELLOW = { filter: "drop-shadow(0 0 5px rgba(236,237,22,0.55))" };

/**
 * Ciclista de lado, pedalando numa bike indoor. REDESIGN-3.md item 1: a
 * versão anterior (traços finos de 3-6px) lia como "boneco de palitinho
 * parado ao lado de uma roda" — esta usa traços grossos de ponta
 * arredondada (10-16px) pra ter volume de corpo de verdade, um quadro de
 * bike preenchido (não só contorno) com volante de inércia grande, e as
 * pernas presas ao mesmo grupo que gira a manivela — cada perna é 1 segmento
 * rígido do quadril (fixo) até o pedal (girando), then o comprimento/ângulo
 * aparente muda a cada quadro e dá a impressão de pedalada em círculo
 * completo sem precisar de joelho articulado (over-engenharia pra um ícone
 * decorativo pequeno).
 */
export function CyclistPedaling({ className }: { className?: string }) {
  const crankCenter = { x: 158, y: 176 };
  const wheelCenter = { x: 236, y: 168 };
  const hip = { x: 196, y: 90 };
  const shoulder = { x: 158, y: 54 };
  const handlebar = { x: 224, y: 92 };

  return (
    <svg viewBox="0 0 320 220" fill="none" className={clsx("overflow-visible", className)} aria-hidden>
      {/* quadro da bike: triangulo preenchido (massa de verdade, nao so contorno) + selim */}
      <g style={GLOW}>
        <path
          d={`M${crankCenter.x} ${crankCenter.y} L${wheelCenter.x} ${wheelCenter.y} L${hip.x - 4} ${hip.y + 10} Z`}
          fill="#EC0A67"
          fillOpacity="0.55"
          stroke="#EC0A67"
          strokeWidth="9"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* coluna do selim + selim */}
        <line x1={hip.x - 4} y1={hip.y + 10} x2={hip.x} y2={hip.y} stroke="#EC0A67" strokeWidth="9" strokeLinecap="round" />
        <path d={`M${hip.x - 11} ${hip.y - 2} Q${hip.x} ${hip.y - 10} ${hip.x + 11} ${hip.y - 2}`} stroke="#EC0A67" strokeWidth="9" strokeLinecap="round" />
        {/* garfo dianteiro ate o guidao */}
        <line x1={wheelCenter.x} y1={wheelCenter.y} x2={handlebar.x} y2={handlebar.y + 4} stroke="#EC0A67" strokeWidth="9" strokeLinecap="round" />
        <path d={`M${handlebar.x - 16} ${handlebar.y} Q${handlebar.x - 4} ${handlebar.y - 10} ${handlebar.x + 10} ${handlebar.y - 6}`} stroke="#EC0A67" strokeWidth="9" strokeLinecap="round" />
      </g>

      {/* volante de inercia grande, com cubo e raios amarelos */}
      <g className="motion-safe:animate-wheel-spin" style={{ transformOrigin: `${wheelCenter.x}px ${wheelCenter.y}px`, ...GLOW_YELLOW }}>
        <circle cx={wheelCenter.x} cy={wheelCenter.y} r="40" stroke="#ECED16" strokeWidth="7" />
        <circle cx={wheelCenter.x} cy={wheelCenter.y} r="7" fill="#ECED16" />
        {/* raios: deltas pre-calculados (nao Math.sin/cos no render) — o
            mesmo bug de hidratacao do WheelCloseup (ver REDESIGN-2.md):
            o ultimo digito de ponto flutuante pode divergir entre o V8 do
            servidor e do navegador. */}
        {[
          [32, 0],
          [22.6, 22.6],
          [0, 32],
          [-22.6, 22.6],
        ].map(([dx, dy], i) => (
          <line
            key={i}
            x1={wheelCenter.x + dx}
            y1={wheelCenter.y + dy}
            x2={wheelCenter.x - dx}
            y2={wheelCenter.y - dy}
            stroke="#ECED16"
            strokeWidth="3"
            opacity="0.8"
          />
        ))}
      </g>

      {/* pernas presas ao grupo que gira (quadril fixo, pe no pedal girando) —
          pedais em cima/embaixo (nao lado a lado) pra ler como pedalada em
          vez de pernas abertas. */}
      <g className="motion-safe:animate-pedal-spin" style={{ transformOrigin: `${crankCenter.x}px ${crankCenter.y}px` }}>
        <line x1={hip.x} y1={hip.y} x2={crankCenter.x} y2={crankCenter.y + 24} stroke="#faf8ff" strokeWidth="13" strokeLinecap="round" opacity="0.95" />
        <line x1={hip.x} y1={hip.y} x2={crankCenter.x} y2={crankCenter.y - 24} stroke="#faf8ff" strokeWidth="13" strokeLinecap="round" opacity="0.6" />
        <circle cx={crankCenter.x} cy={crankCenter.y + 24} r="6" fill="#EC0A67" style={GLOW} />
        <circle cx={crankCenter.x} cy={crankCenter.y - 24} r="6" fill="#EC0A67" style={GLOW} opacity="0.7" />
      </g>
      <circle cx={crankCenter.x} cy={crankCenter.y} r="5" fill="#EC0A67" style={GLOW} />

      {/* corpo do ciclista: tronco e braco grossos (volume de verdade), inclinado pra frente */}
      <g className="motion-safe:animate-body-bob" style={{ transformOrigin: `${hip.x}px ${hip.y}px` }}>
        <line x1={hip.x} y1={hip.y} x2={shoulder.x} y2={shoulder.y} stroke="#faf8ff" strokeWidth="17" strokeLinecap="round" />
        <line x1={shoulder.x} y1={shoulder.y} x2={handlebar.x} y2={handlebar.y} stroke="#faf8ff" strokeWidth="11" strokeLinecap="round" />
        <circle cx={shoulder.x + 2} cy={shoulder.y - 13} r="14" fill="#faf8ff" />
      </g>
    </svg>
  );
}

/** Varias bikes indoor em perspectiva (sala do studio), decorativo. */
export function BikesPerspective({ className }: { className?: string }) {
  const bikes = [
    { x: 40, y: 150, r: 22, o: 0.5 },
    { x: 110, y: 130, r: 18, o: 0.4 },
    { x: 180, y: 150, r: 22, o: 0.5 },
    { x: 250, y: 130, r: 18, o: 0.4 },
    { x: 320, y: 150, r: 22, o: 0.5 },
    { x: 75, y: 90, r: 13, o: 0.3 },
    { x: 215, y: 90, r: 13, o: 0.3 },
    { x: 285, y: 90, r: 13, o: 0.3 },
  ];
  return (
    <svg viewBox="0 0 360 200" fill="none" className={className} aria-hidden>
      {bikes.map((b, i) => (
        <g key={i} opacity={b.o}>
          <circle cx={b.x} cy={b.y} r={b.r} stroke="#EC0A67" strokeWidth="2.5" />
          <line x1={b.x - b.r * 0.7} y1={b.y} x2={b.x + b.r * 0.7} y2={b.y} stroke="#ECED16" strokeWidth="1.5" />
          <line x1={b.x} y1={b.y - b.r * 0.7} x2={b.x} y2={b.y + b.r * 0.7} stroke="#ECED16" strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  );
}

/** Close-up de roda/pedivela, girando bem devagar — decoracao de fundo discreta. */
export function WheelCloseup({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" className={clsx("motion-safe:animate-[wheel-spin_14s_linear_infinite]", className)} aria-hidden>
      <circle cx="100" cy="100" r="90" stroke="#EC0A67" strokeWidth="2" opacity="0.6" />
      <circle cx="100" cy="100" r="60" stroke="#EC0A67" strokeWidth="1.5" opacity="0.4" />
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        // REDESIGN-2.md bugfix: `Math.sin`/`Math.cos` podem devolver o
        // último dígito diferente entre o V8 do servidor (Node) e o do
        // navegador (hydration mismatch real, visto em produção) —
        // arredondar pra 2 casas torna a string sempre idêntica dos dois
        // lados, sem perda visual nenhuma num ícone de 200x200.
        const x1 = Math.round((100 + Math.cos(angle) * 20) * 100) / 100;
        const y1 = Math.round((100 + Math.sin(angle) * 20) * 100) / 100;
        const x2 = Math.round((100 + Math.cos(angle) * 90) * 100) / 100;
        const y2 = Math.round((100 + Math.sin(angle) * 90) * 100) / 100;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#ECED16" strokeWidth="1.5" opacity="0.35" />;
      })}
      <circle cx="100" cy="100" r="10" fill="#EC0A67" opacity="0.6" />
    </svg>
  );
}

/** Linhas de velocidade / rastros de luz neon, rolando devagar (loop sem costura: conteudo duplicado, translateX 0 -> -50%). */
export function SpeedLines({ className }: { className?: string }) {
  const linha = (y: number, w: number, color: string, o: number) => (
    <rect x="0" y={y} width={w} height="2.5" rx="1.25" fill={color} opacity={o} />
  );
  return (
    <div className={clsx("overflow-hidden", className)} aria-hidden>
      <svg viewBox="0 0 400 120" fill="none" width="200%" height="100%" className="motion-safe:animate-speed-scroll">
        <g>
          {linha(20, 140, "#EC0A67", 0.5)}
          {linha(45, 90, "#ECED16", 0.35)}
          {linha(70, 160, "#EC0A67", 0.3)}
          {linha(95, 70, "#ECED16", 0.25)}
        </g>
        <g transform="translate(400,0)">
          {linha(20, 140, "#EC0A67", 0.5)}
          {linha(45, 90, "#ECED16", 0.35)}
          {linha(70, 160, "#EC0A67", 0.3)}
          {linha(95, 70, "#ECED16", 0.25)}
        </g>
      </svg>
    </div>
  );
}

/** Bike parada, balancando de leve — para estados vazios ("bora pedalar?"). */
export function SwayingBike({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 90"
      fill="none"
      className={clsx("motion-safe:animate-sway", className)}
      style={{ transformOrigin: "50px 85px" }}
      aria-hidden
    >
      <g stroke="currentColor" strokeWidth="3.5" strokeLinecap="round">
        <circle cx="25" cy="65" r="18" opacity="0.8" />
        <circle cx="75" cy="65" r="18" opacity="0.8" />
        <path d="M25 65 L48 30 L75 65 M48 30 L40 15 L25 15 M48 30 L62 30" />
      </g>
    </svg>
  );
}
