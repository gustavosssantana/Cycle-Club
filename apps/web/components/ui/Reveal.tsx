import type { ElementType, ReactNode } from "react";
import clsx from "clsx";

/**
 * REDESIGN.md: "conteúdo sobe e aparece em cascata (cartões um depois do
 * outro, ~40ms de intervalo)". Usa a keyframe `fade-up-in` (só
 * transform/opacity) com atraso por índice — `motion-safe:` já deixa
 * `prefers-reduced-motion` pular isso sem precisar de outra checagem.
 */
export function Reveal({
  children,
  index = 0,
  as,
  className,
  stepMs = 40,
  style,
  ...rest
}: {
  children: ReactNode;
  index?: number;
  as?: ElementType;
  className?: string;
  stepMs?: number;
  style?: Record<string, unknown>;
  [key: string]: unknown;
}) {
  const Tag = as ?? "div";
  return (
    <Tag className={clsx("motion-safe:animate-fade-up-in", className)} style={{ ...style, animationDelay: `${index * stepMs}ms` }} {...rest}>
      {children}
    </Tag>
  );
}
