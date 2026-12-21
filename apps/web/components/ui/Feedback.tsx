import clsx from "clsx";
import { AlertTriangle, CheckCircle2, Inbox, Info, XCircle } from "lucide-react";
import { WheelSpinner } from "./WheelSpinner";
import { SwayingBike } from "./Illustrations";
import { FundoStudio } from "./FundoStudio";

export function Spinner({ label = "Carregando..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-texto-suave">
      <WheelSpinner className="h-4 w-4" />
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  illustration = "caixa",
}: {
  title: string;
  description?: string;
  /** REDESIGN-2.md item C.5: estados vazios de reserva usam a bike balançando em vez do ícone genérico. */
  illustration?: "caixa" | "bike";
}) {
  return (
    <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-card border border-dashed border-borda py-10 text-center">
      {illustration === "bike" && <FundoStudio variante="discreta" />}
      {illustration === "bike" ? (
        <SwayingBike className="h-10 w-10 text-texto-suave" />
      ) : (
        <Inbox className="h-6 w-6 text-texto-suave" aria-hidden />
      )}
      <p className="text-sm font-bold text-texto">{title}</p>
      {description && <p className="text-xs text-texto-suave">{description}</p>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-card border border-perigo/30 bg-perigo/10 py-8 text-center">
      <XCircle className="h-5 w-5 text-perigo" aria-hidden />
      <p className="text-sm text-perigo">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-bold text-destaque underline underline-offset-2">
          Tentar de novo
        </button>
      )}
    </div>
  );
}

type Tone = "neutral" | "sucesso" | "aviso" | "perigo";

const TONE_ICON: Record<Tone, typeof CheckCircle2> = {
  neutral: Info,
  sucesso: CheckCircle2,
  aviso: AlertTriangle,
  perigo: XCircle,
};

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-raised text-texto-suave border-borda",
  sucesso: "bg-sucesso/10 text-sucesso border-sucesso/30",
  aviso: "bg-aviso/10 text-realce border-aviso/30",
  perigo: "bg-perigo/10 text-perigo border-perigo/30",
};

/** Status sempre com texto e icone, nunca so cor (FRONTEND.md, item 2.4). */
export function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: Tone }) {
  const Icon = TONE_ICON[tone];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold",
        TONE_CLASSES[tone],
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {children}
    </span>
  );
}

export function Alert({ children, tone = "neutral" }: { children: React.ReactNode; tone?: Tone }) {
  const Icon = TONE_ICON[tone];
  return (
    <div className={clsx("flex items-start gap-2.5 rounded-control border px-4 py-3 text-sm", TONE_CLASSES[tone])}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
