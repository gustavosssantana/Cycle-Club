"use client";

import { useState } from "react";
import { Calendar, ShoppingBag, Sparkles, Users } from "lucide-react";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
import { MetricCard } from "../../../../components/ui/MetricCard";
import { ErrorState } from "../../../../components/ui/Feedback";
import { SkeletonStats } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";
import { Reveal } from "../../../../components/ui/Reveal";

interface Funil {
  agendou: number;
  compareceu: number;
  comprou: number;
}

export default function RelatorioFunilPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(() => api.get<Funil>(`/gestao/relatorios/funil-experimental?${query}`), [query]);

  const etapas = data
    ? [
        { label: "Agendou", valor: data.agendou },
        { label: "Compareceu", valor: data.compareceu },
        { label: "Comprou", valor: data.comprou },
      ]
    : [];
  const max = Math.max(1, ...etapas.map((e) => e.valor));

  const comparecimentoPercent = data && data.agendou > 0 ? Math.round((data.compareceu / data.agendou) * 100) : 0;
  const conversaoPercent = data && data.compareceu > 0 ? Math.round((data.comprou / data.compareceu) * 100) : 0;

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Funil da aula experimental"
        description="Da primeira aula ao próximo compromisso."
        action={<ExportButton path={`/gestao/relatorios/funil-experimental/exportar?${query}`} filename="funil-experimental.xlsx" />}
      />

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonStats />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Reveal index={0}>
              <MetricCard label="Agendamentos" value={String(data.agendou)} icon={Calendar} />
            </Reveal>
            <Reveal index={1}>
              <MetricCard label="Comparecimento" value={`${comparecimentoPercent}%`} hint={`${data.compareceu} de ${data.agendou} agendamentos`} icon={Users} />
            </Reveal>
            <Reveal index={2}>
              <MetricCard label="Conversão em compra" value={`${conversaoPercent}%`} hint={`${data.comprou} de ${data.compareceu} comparecimentos`} icon={ShoppingBag} />
            </Reveal>
            <Reveal index={3}>
              <MetricCard label="Novos clientes" value={String(data.comprou)} icon={Sparkles} />
            </Reveal>
          </div>

          <Card>
            <h2 className="mb-4 text-lg font-bold text-texto">Funil da aula experimental</h2>
            <div className="flex flex-col gap-4">
              {etapas.map((etapa, i) => (
                <Reveal
                  key={etapa.label}
                  index={i}
                  className="flex origin-left items-center justify-between rounded-control px-6 py-5 text-texto"
                  style={{
                    width: `${Math.max(25, (etapa.valor / max) * 100)}%`,
                    background: i === etapas.length - 1 ? "#EC0A67" : "linear-gradient(90deg, #70244f, #EC0A67)",
                  }}
                >
                  <span>{etapa.label}</span>
                  <strong className="text-xl">{etapa.valor}</strong>
                </Reveal>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
