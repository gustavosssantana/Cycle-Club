"use client";

import { Input } from "../ui/Input";

export interface Periodo {
  de: string;
  ate: string;
}

export function PeriodFilter({ periodo, onChange }: { periodo: Periodo; onChange: (periodo: Periodo) => void }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-texto-suave">De</span>
        <Input type="date" value={periodo.de} onChange={(e) => onChange({ ...periodo, de: e.target.value })} />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs text-texto-suave">Até</span>
        <Input type="date" value={periodo.ate} onChange={(e) => onChange({ ...periodo, ate: e.target.value })} />
      </div>
    </div>
  );
}

export function periodoToQuery(periodo: Periodo): string {
  const params = new URLSearchParams();
  if (periodo.de) params.set("de", periodo.de);
  if (periodo.ate) params.set("ate", periodo.ate);
  return params.toString();
}
