"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Avatar } from "../../../../components/ui/Avatar";
import { DataTable, DataRow, DataCell } from "../../../../components/ui/DataTable";
import { ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";

interface Professor {
  professorId: string;
  nome: string;
  aulas: number;
  ocupacaoMediaPercent: number;
  avaliacaoMedia: number | null;
}

export default function RelatorioProfessoresPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(() => api.get<{ professores: Professor[] }>(`/gestao/relatorios/professores?${query}`), [query]);

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Desempenho dos professores"
        description="Lotação e avaliações."
        action={<ExportButton path={`/gestao/relatorios/professores/exportar?${query}`} filename="professores.xlsx" />}
      />

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.professores.length === 0 && <EmptyState title="Nenhum professor cadastrado." />}

      {data && data.professores.length > 0 && (
        <DataTable columns={["Professor", "Aulas", "Lotação", "Nota"]}>
          {data.professores.map((p) => (
            <DataRow key={p.professorId}>
              <DataCell>
                <div className="flex items-center gap-3 font-bold text-texto">
                  <Avatar name={p.nome} size={32} />
                  {p.nome}
                </div>
              </DataCell>
              <DataCell>{p.aulas}</DataCell>
              <DataCell>{p.ocupacaoMediaPercent}%</DataCell>
              <DataCell>
                {p.avaliacaoMedia != null ? (
                  <span className="flex items-center gap-1.5 text-realce">
                    <Star className="h-3.5 w-3.5 fill-current" aria-hidden /> {p.avaliacaoMedia} / 5
                  </span>
                ) : (
                  "—"
                )}
              </DataCell>
            </DataRow>
          ))}
        </DataTable>
      )}
    </div>
  );
}
