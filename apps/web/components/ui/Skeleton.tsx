import clsx from "clsx";

/**
 * MELHORIAS.md Fase 3: esqueleto no lugar de tela em branco/spinner solto —
 * o bloco já ocupa o espaço que o conteúdo real vai ocupar, pra não haver
 * salto de layout quando o dado chega. CSS puro (`animate-pulse` do
 * Tailwind), sem biblioteca. REDESIGN-2.md, pedido extra C.4: "skeletons
 * com brilho" — uma faixa clara varre o bloco em loop, por cima do pulso.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={clsx("relative animate-pulse overflow-hidden rounded-control bg-raised", className)} aria-hidden>
      <span
        className="absolute inset-y-0 left-0 w-1/3 motion-safe:animate-skeleton-sheen"
        style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent)" }}
      />
    </div>
  );
}

/** Esqueleto para telas de lista/cartão (agenda, histórico, relatórios em lista). */
export function SkeletonList({ linhas = 4 }: { linhas?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: linhas }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-card border border-borda p-4">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Esqueleto para grades de cartão (planos, loja, cupons). */
export function SkeletonCards({ cartoes = 3 }: { cartoes?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: cartoes }).map((_, i) => (
        <div key={i} className="space-y-3 rounded-card border border-borda p-5">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-8 w-24" />
        </div>
      ))}
    </div>
  );
}

/** Esqueleto para painéis de número (início do aluno/professor/gestão). */
export function SkeletonStats({ cartoes = 4 }: { cartoes?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: cartoes }).map((_, i) => (
        <div key={i} className="space-y-2 rounded-card border border-borda p-5">
          <Skeleton className="h-3 w-1/2" />
          <Skeleton className="h-6 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Esqueleto para tabelas de relatório. */
export function SkeletonTable({ linhas = 5, colunas = 4 }: { linhas?: number; colunas?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: linhas }).map((_, i) => (
        <div key={i} className="flex gap-3 rounded-control border border-borda p-3">
          {Array.from({ length: colunas }).map((_, j) => (
            <Skeleton key={j} className="h-3.5 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
