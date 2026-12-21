import { Bike, Timer, Users } from "lucide-react";
import clsx from "clsx";
import { Card } from "./Card";
import { StatusBadge } from "./StatusBadge";

/**
 * REDESIGN-2.md item 4: substitui o `ClassCard` antigo (cartão grande, com
 * botão de contorno) por uma linha compacta — horário grande à esquerda,
 * nome da aula + professor + duração, vagas com ícone âmbar e botão
 * preenchido "Escolher vaga" (referência 02). "Lotada" vira contorno
 * "Entrar na lista de espera", igual ao resto do site.
 *
 * REDESIGN-3.md item 3: no desktop isso era um `flex` sem larguras fixas —
 * cada linha ficava larga conforme o próprio conteúdo (hora + ícone +
 * nome), então as colunas não alinhavam entre as linhas e sobrava um vão
 * enorme à direita (o botão "cola" onde o conteúdo termina, não na borda
 * do cartão). Virou `grid` com colunas de largura fixa (hora / aula+
 * professor / vagas / botão) — iguais em toda linha, e o botão sempre
 * encostado na borda direita do cartão.
 */
export function ClassRow({
  time,
  durationMin,
  title,
  professorName,
  vagas,
  lotada,
  finalizada,
  statusLabel,
  actions,
  className,
}: {
  time: string;
  durationMin: number;
  title: string;
  professorName: string;
  vagas?: number;
  lotada?: boolean;
  finalizada?: boolean;
  /** Rótulo visível (ex.: "Finalizada", "Cancelada") quando a aula já passou. */
  statusLabel?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={clsx(
        "flex flex-col gap-3 sm:grid sm:grid-cols-[88px_1fr_248px] sm:items-center sm:gap-4",
        className,
      )}
    >
      <div className="flex shrink-0 flex-col items-start">
        <span className="font-display text-2xl leading-none text-texto">{time}</span>
        <span className="mt-1 flex items-center gap-1 text-[11px] text-texto-suave">
          <Timer className="h-3 w-3" aria-hidden /> {durationMin} min
        </span>
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-destaque/15 text-destaque">
          <Bike className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="truncate text-[1rem] font-bold text-texto">{title}</h3>
          <p className="truncate text-xs text-texto-suave">Professor(a) {professorName}</p>
        </div>
      </div>

      {/* Coluna de vagas/ação (ou status, se já passou) — sempre encostada
          na borda direita do cartão, mesma largura em toda linha. */}
      {finalizada ? (
        statusLabel && (
          <div className="flex w-full shrink-0 sm:w-auto sm:justify-self-end">
            <StatusBadge status={statusLabel} />
          </div>
        )
      ) : (
        <div className="flex w-full shrink-0 items-center justify-between gap-3 sm:w-auto sm:justify-self-end">
          {!lotada && vagas != null && (
            <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-bold text-realce">
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden /> {vagas} vaga{vagas === 1 ? "" : "s"} livre{vagas === 1 ? "" : "s"}
            </span>
          )}
          {actions}
        </div>
      )}
    </Card>
  );
}
