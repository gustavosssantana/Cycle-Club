"use client";

import { useMemo, useState } from "react";
import { Bike as BikeIcon } from "lucide-react";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
import { MetricCard } from "../../../../components/ui/MetricCard";
import { BikeGrid } from "../../../../components/ui/BikeGrid";
import { ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";
import { Reveal } from "../../../../components/ui/Reveal";

interface Bike {
  spotNumber: number;
  vezesEscolhida: number;
}

interface RoomSpot {
  id: string;
  number: number;
  row: number;
  col: number;
  isProfessorSpot: boolean;
  visible: boolean;
}

export default function RelatorioMapaSalaPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(() => api.get<{ bikes: Bike[] }>(`/gestao/relatorios/mapa-sala?${query}`), [query]);
  const { data: bikesData } = useApiData(() => api.get<{ bikes: RoomSpot[] }>("/gestao/bikes"));
  const spots = (bikesData?.bikes ?? []).filter((s) => s.visible);

  const max = Math.max(1, ...(data?.bikes.map((b) => b.vezesEscolhida) ?? [1]));
  const usage = useMemo(() => {
    const map: Record<number, number> = {};
    data?.bikes.forEach((b) => {
      map[b.spotNumber] = Math.round((b.vezesEscolhida / max) * 100);
    });
    return map;
  }, [data, max]);

  const maisUsada = data?.bikes.reduce<Bike | undefined>((a, b) => (b.vezesEscolhida > (a?.vezesEscolhida ?? -1) ? b : a), undefined);
  const totalEscolhas = data?.bikes.reduce((s, b) => s + b.vezesEscolhida, 0) ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Mapa de uso da sala"
        description="Frequência de uso das bikes."
        action={<ExportButton path={`/gestao/relatorios/mapa-sala/exportar?${query}`} filename="mapa-sala.xlsx" />}
      />

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonTable linhas={4} colunas={5} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.bikes.length === 0 && <EmptyState title="Sem dados nesse período." />}

      {data && data.bikes.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-[1fr_280px]">
          {/* min-w-0: mesmo motivo do mapa de bikes do aluno (MELHORIAS.md Fase 4) — sem isso, o item de grid não encolhe e a página ganha scroll horizontal no celular. */}
          <Card className="min-w-0">
            <BikeGrid spots={spots} usage={usage} />
            <div className="mt-6 flex items-center gap-3 text-xs text-texto-suave">
              <span>Menos usada</span>
              <span
                className="h-2.5 w-40 rounded-full"
                style={{ background: "linear-gradient(90deg, #582044, #b3195c, #a38722)" }}
              />
              <span>Mais usada</span>
            </div>
          </Card>

          <div className="flex flex-col gap-4">
            <Reveal index={0}>
              <MetricCard
                label="Bike mais usada"
                value={maisUsada ? `Bike ${String(maisUsada.spotNumber).padStart(2, "0")}` : "—"}
                hint={maisUsada ? `${maisUsada.vezesEscolhida} vezes escolhida` : undefined}
                icon={BikeIcon}
              />
            </Reveal>
            <Reveal index={1}>
              <MetricCard label="Total de escolhas no período" value={String(totalEscolhas)} icon={BikeIcon} />
            </Reveal>
          </div>
        </div>
      )}
    </div>
  );
}
