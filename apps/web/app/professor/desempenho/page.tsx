"use client";

import dynamic from "next/dynamic";
import { Star, Users } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { MetricCard } from "../../../components/ui/MetricCard";
// MELHORIAS.md Fase 2: recharts só entra no bundle de quem abre esta tela.
const Chart = dynamic(() => import("../../../components/ui/Chart").then((m) => m.Chart), {
  ssr: false,
  loading: () => <div className="h-60 w-full animate-pulse rounded-card bg-raised" />,
});
import { ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonStats } from "../../../components/ui/Skeleton";
import { Reveal } from "../../../components/ui/Reveal";
import { useCountUp } from "../../../lib/motion";

/** Mesmo motivo do `MetricCardContada` em aluno/estatisticas: hook precisa
 * de componente próprio porque a página retorna cedo (loading/erro/vazio). */
function LotacaoMediaCard({ percent }: { percent: number }) {
  const contado = useCountUp(percent);
  return <MetricCard label="Lotação média" value={`${contado}%`} icon={Users} />;
}

interface Mes {
  mes: string;
  lotacaoMediaPercent: number;
  avaliacaoMedia: number | null;
  totalAulas: number;
}

export default function DesempenhoPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ meses: Mes[] }>("/professor/desempenho"));

  if (loading) return <SkeletonStats />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const atual = data.meses.at(-1);

  return (
    <div>
      <PageHeader eyebrow="Professor" title="Meu desempenho" description="Acompanhe o impacto da sua energia." />

      {data.meses.length === 0 ? (
        <EmptyState title="Ainda não há aulas finalizadas para mostrar." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Reveal index={0}>
              <LotacaoMediaCard percent={atual?.lotacaoMediaPercent ?? 0} />
            </Reveal>
            <Reveal index={1}>
              <MetricCard label="Nota das aulas" value={atual?.avaliacaoMedia != null ? `${atual.avaliacaoMedia} / 5` : "—"} icon={Star} />
            </Reveal>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Reveal index={0} as={Card}>
              <h2 className="mb-4 text-lg font-bold text-texto">Lotação por mês</h2>
              <Chart data={data.meses.map((m) => ({ label: m.mes, value: m.lotacaoMediaPercent }))} type="bar" valueFormatter={(v) => `${v}%`} />
            </Reveal>
            <Reveal index={1} as={Card}>
              <h2 className="mb-4 text-lg font-bold text-texto">Nota média por mês</h2>
              <Chart data={data.meses.map((m) => ({ label: m.mes, value: m.avaliacaoMedia ?? 0 }))} type="line" />
            </Reveal>
          </div>
        </>
      )}
    </div>
  );
}
