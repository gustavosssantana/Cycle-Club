import type { ElementType } from "react";
import clsx from "clsx";

/**
 * REDESIGN.md: "título na fonte pincelada com uma palavra em magenta e um
 * sublinhado em pincel amarelo, além de 'faíscas' amarelas (3 tracinhos) ao
 * lado". Uma palavra/trecho só (a `highlight`) — nunca a frase inteira —
 * pra não misturar sublinhado com texto que não devia ter. Quando não há
 * `highlight` explícito, destaca a última palavra por padrão (convenção
 * usada em todas as referências: "Escolher **Bike**", "Minhas
 * **Reservas**", "Painel de **Gestão**").
 */
export function Sparks({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={clsx("text-realce motion-safe:animate-spark-blink", className)} aria-hidden>
      <path d="M5 4L9 8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M3 12.5H8.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M5 21L9 17" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function HighlightWord({ children, delayMs = 150 }: { children: string; delayMs?: number }) {
  return (
    // REDESIGN-2.md bugfix: `whitespace-nowrap` aqui fazia frases de
    // destaque longas ("PRIMEIRO GIRO.") vazarem pra fora do cartão de
    // cadastro (coluna estreita, título "lg" bem maior desde o
    // REDESIGN-2.md item 2) — sem nowrap, a palavra/frase quebra linha
    // normalmente quando precisa, e o sublinhado (absoluto, cobre a caixa
    // inteira) continua por baixo da última linha.
    <span className="relative inline-block text-destaque">
      {children}
      <span
        aria-hidden
        className="absolute -bottom-1 left-0 right-0 h-[0.16em] origin-left rounded-full bg-aviso motion-safe:animate-draw-x"
        style={{ animationDelay: `${delayMs}ms` }}
      />
    </span>
  );
}

export function BrushTitle({
  children,
  highlight,
  as,
  size = "lg",
  sparks = true,
  underline = true,
  className,
}: {
  children: string;
  /** Trecho exato a destacar em magenta + sublinhado. Padrão: a última palavra. */
  highlight?: string;
  as?: ElementType;
  size?: "lg" | "md" | "sm";
  sparks?: boolean;
  underline?: boolean;
  className?: string;
}) {
  const Tag = as ?? "h1";
  const palavras = children.trim().split(/\s+/);
  const alvo = highlight ?? palavras[palavras.length - 1] ?? "";
  const idx = alvo ? children.lastIndexOf(alvo) : -1;
  const antes = idx >= 0 ? children.slice(0, idx) : children;
  const destaque = idx >= 0 ? children.slice(idx, idx + alvo.length) : "";
  const depois = idx >= 0 ? children.slice(idx + alvo.length) : "";

  return (
    <Tag
      className={clsx(
        "font-display leading-[1.05] text-texto motion-safe:animate-fade-up-in",
        // REDESIGN-2.md item 2: títulos pincelados precisam dominar o topo
        // (~40-48px celular, ~56-64px desktop) — "lg" (usado por padrão em
        // toda página via PageHeader) sobe de 30/36px pra 40/60px.
        size === "lg" && "text-[2.5rem] sm:text-6xl",
        size === "md" && "text-3xl sm:text-4xl",
        size === "sm" && "text-2xl sm:text-3xl",
        className,
      )}
    >
      {antes}
      {destaque && (underline ? <HighlightWord>{destaque}</HighlightWord> : <span className="text-destaque">{destaque}</span>)}
      {depois}
      {sparks && <Sparks className="ml-2 inline-block h-[0.6em] w-[0.6em] align-middle" />}
    </Tag>
  );
}
