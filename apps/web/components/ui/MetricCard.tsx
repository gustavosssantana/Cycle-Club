import type { LucideIcon } from "lucide-react";
import clsx from "clsx";
import { Card } from "./Card";

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "aviso" | "perigo";
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-texto-suave">{label}</span>
        {Icon && <Icon className="h-5 w-5 text-destaque" aria-hidden />}
      </div>
      <div className="mt-2.5 text-[1.8rem] font-bold leading-tight text-texto">{value}</div>
      {hint && (
        <div
          className={clsx(
            "mt-1 text-xs",
            tone === "aviso" && "text-realce",
            tone === "perigo" && "text-perigo",
            tone === "default" && "text-sucesso",
          )}
        >
          {hint}
        </div>
      )}
    </Card>
  );
}
