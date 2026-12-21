"use client";

import { TrendingUp } from "lucide-react";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { formatCents } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { MetricCard } from "../../../../components/ui/MetricCard";
import { ErrorState } from "../../../../components/ui/Feedback";
import { SkeletonStats } from "../../../../components/ui/Skeleton";
import { ExportButton } from "../../../../components/reports/ExportButton";
import { Reveal } from "../../../../components/ui/Reveal";

interface Previsao {
  mes: string;
  receitaPrevistaCents: number;
}

export default function RelatorioPrevisaoPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ previsao: Previsao[] }>("/gestao/relatorios/previsao-receita"));

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Previsão de receita"
        description="Próximos 3 meses, baseada nos planos mensais ativos hoje."
        action={<ExportButton path="/gestao/relatorios/previsao-receita/exportar" filename="previsao-receita.xlsx" />}
      />

      {loading && <SkeletonStats cartoes={3} />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid gap-4 sm:grid-cols-3">
        {data?.previsao.map((p, i) => (
          <Reveal key={p.mes} index={i}>
            <MetricCard label={p.mes} value={formatCents(p.receitaPrevistaCents)} icon={TrendingUp} />
          </Reveal>
        ))}
      </div>
    </div>
  );
}
