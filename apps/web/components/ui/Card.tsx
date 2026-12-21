import type { HTMLAttributes } from "react";
import clsx from "clsx";

/**
 * REDESIGN-4.md item 1: o cartão base era um degradê de hex fixo — nunca
 * acompanhava o tema (ficava escuro dentro do modo Dia). `bg-base-elevated`
 * é o token certo pra "superfície 1 nível acima do fundo da página" nos
 * dois modos (ver `app/globals.css`).
 */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={clsx("rounded-card border border-borda bg-base-elevated p-6", className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 className={clsx("text-lg font-bold tracking-tight text-texto", className)} {...props} />;
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="flex flex-col gap-1.5 p-5">
      <span className="text-xs font-medium text-texto-suave">{label}</span>
      <span className="text-3xl font-bold text-texto">{value}</span>
      {hint && <span className="text-xs text-sucesso">{hint}</span>}
    </Card>
  );
}
