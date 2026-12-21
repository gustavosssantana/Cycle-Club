"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Star } from "lucide-react";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { MODALIDADE_LABEL } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
// MELHORIAS.md Fase 2: recharts só entra no bundle de quem abre esta tela.
const Chart = dynamic(() => import("../../../../components/ui/Chart").then((m) => m.Chart), {
  ssr: false,
  loading: () => <div className="h-60 w-full animate-pulse rounded-card bg-raised" />,
});
import { ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonStats } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";
import { Reveal } from "../../../../components/ui/Reveal";

interface Modalidade {
  modalidade: string;
  aulas: number;
  ocupacaoPercent: number;
  avaliacaoMedia: number | null;
}

export default function RelatorioModalidadesPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(() => api.get<{ modalidades: Modalidade[] }>(`/gestao/relatorios/modalidades?${query}`), [query]);

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Comparativo de modalidades"
        description="Resultados das aulas, professores e modalidades."
        action={<ExportButton path={`/gestao/relatorios/modalidades/exportar?${query}`} filename="modalidades.xlsx" />}
      />

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonStats />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.modalidades.length === 0 && <EmptyState title="Sem dados nesse período." />}
      {/* REDESIGN-3.md item 5: "esconda o comparativo de modalidades se só
          houver uma" — o studio hoje é só indoor cycling, um gráfico de
          comparação com 1 barra só não serve pra nada; mostra um aviso no
          lugar em vez de um gráfico sem graça. */}
      {!loading && !error && data && data.modalidades.length === 1 && (
        <EmptyState title="Só uma modalidade ativa" description="O comparativo aparece quando o estúdio tiver mais de uma modalidade de aula." />
      )}

      {data && data.modalidades.length > 1 && (
        <>
          <Card>
            <h2 className="mb-4 text-lg font-bold text-texto">Lotação por modalidade</h2>
            <Chart
              data={data.modalidades.map((m) => ({ label: MODALIDADE_LABEL[m.modalidade] ?? m.modalidade, value: m.ocupacaoPercent }))}
              type="bar"
              valueFormatter={(v) => `${v}%`}
            />
          </Card>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {data.modalidades.map((m, i) => (
              <Reveal key={m.modalidade} index={i} as={Card}>
                <p className="font-bold text-texto">{MODALIDADE_LABEL[m.modalidade] ?? m.modalidade}</p>
                <p className="mt-3 text-2xl font-bold text-texto">{m.ocupacaoPercent}%</p>
                <p className="text-xs text-texto-suave">{m.aulas} aulas</p>
                {m.avaliacaoMedia != null && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-realce">
                    <Star className="h-3.5 w-3.5 fill-current" aria-hidden /> {m.avaliacaoMedia} / 5
                  </p>
                )}
              </Reveal>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
