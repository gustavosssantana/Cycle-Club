"use client";

import dynamic from "next/dynamic";
import { Award, Clock, Flame, Star } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { MODALIDADE_LABEL } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { MetricCard } from "../../../components/ui/MetricCard";
import { ErrorState } from "../../../components/ui/Feedback";
import { SkeletonStats } from "../../../components/ui/Skeleton";
import { Reveal } from "../../../components/ui/Reveal";
import { SpeedGauge } from "../../../components/ui/SpeedGauge";
import { useCountUp } from "../../../lib/motion";

// MELHORIAS.md Fase 2: recharts só entra no bundle de quem abre esta tela.
const Chart = dynamic(() => import("../../../components/ui/Chart").then((m) => m.Chart), {
  ssr: false,
  loading: () => <div className="h-60 w-full animate-pulse rounded-card bg-raised" />,
});

interface Estatisticas {
  aulasPorMes: Array<{ mes: string; quantidade: number }>;
  modalidadeFavorita: string | null;
  professorFavorito: string | null;
  horarioFavorito: string | null;
  totalHoras: number;
  totalAulas: number;
}

/** REDESIGN.md: "total conta de 0 até o valor" — extraído em componente próprio
 * porque `EstatisticasPage` retorna cedo (loading/erro) antes de chegar aqui,
 * e chamar `useCountUp` direto ali violaria as regras de hooks (nº de hooks
 * mudando entre renders). Aqui o hook sempre roda, incondicionalmente. */
function MetricCardContada({ label, countTo, suffix = "", hint, icon }: { label: string; countTo: number; suffix?: string; hint?: string; icon: Parameters<typeof MetricCard>[0]["icon"] }) {
  const contado = useCountUp(countTo);
  return <MetricCard label={label} value={`${contado}${suffix}`} hint={hint} icon={icon} />;
}

export default function EstatisticasPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Estatisticas>("/aluno/estatisticas"));

  if (loading) return <SkeletonStats />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Estatísticas" description="Olhe o quanto você já evoluiu." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal index={0} as={Card} className="items-center justify-center text-center">
          {/* Pedido extra C.10: "velocímetro que sobe nas estatísticas do aluno" — teto decorativo de 20 aulas/mês (ritmo bem alto pro studio). */}
          <SpeedGauge value={data.aulasPorMes.at(-1)?.quantidade ?? 0} max={20} label="Aulas neste mês" />
        </Reveal>
        <Reveal index={1}>
          <MetricCardContada label="Total de aulas" countTo={data.totalAulas} hint="Desde a primeira aula" icon={Award} />
        </Reveal>
        <Reveal index={2}>
          <MetricCardContada label="Horas de treino" countTo={data.totalHoras} suffix="h" hint="Movimento acumulado" icon={Clock} />
        </Reveal>
        <Reveal index={3}>
          <MetricCard label="Modalidade favorita" value={data.modalidadeFavorita ? MODALIDADE_LABEL[data.modalidadeFavorita] ?? data.modalidadeFavorita : "—"} icon={Flame} />
        </Reveal>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-texto">Aulas por mês</h2>
          <Chart data={data.aulasPorMes.map((m) => ({ label: m.mes.slice(5), value: m.quantidade }))} type="bar" />
        </Card>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-texto">Seus favoritos</h2>
          <div className="flex flex-col">
            {[
              { label: "Modalidade", value: data.modalidadeFavorita ? MODALIDADE_LABEL[data.modalidadeFavorita] ?? data.modalidadeFavorita : "—", icon: Flame },
              { label: "Professor", value: data.professorFavorito ?? "—", icon: Star },
              { label: "Horário", value: data.horarioFavorito ?? "—", icon: Clock },
            ].map(({ label, value, icon: Icon }, i) => (
              <Reveal key={label} index={i} stepMs={30} className="flex items-center justify-between border-b border-borda py-4 last:border-0 last:pb-0 first:pt-0">
                <div>
                  <p className="text-xs text-texto-suave">{label}</p>
                  <p className="text-sm font-bold text-texto">{value}</p>
                </div>
                <Icon className="h-4 w-4 text-destaque" aria-hidden />
              </Reveal>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
