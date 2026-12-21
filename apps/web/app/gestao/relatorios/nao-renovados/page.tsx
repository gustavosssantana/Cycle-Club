"use client";

import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { formatDateBr } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { DataTable, DataRow, DataCell } from "../../../../components/ui/DataTable";
import { ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { ExportButton } from "../../../../components/reports/ExportButton";

interface NaoRenovado {
  idMember: number;
  name: string;
  endedAt: string;
}

export default function RelatorioNaoRenovadosPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ alunos: NaoRenovado[] }>("/gestao/relatorios/nao-renovados"));

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Quem não renovou"
        description="Alunos que encerraram o plano e ainda não renovaram."
        action={<ExportButton path="/gestao/relatorios/nao-renovados/exportar" filename="nao-renovados.xlsx" />}
      />

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.alunos.length === 0 && <EmptyState title="Todo mundo renovou! 🎉" />}

      {data && data.alunos.length > 0 && (
        <DataTable columns={["Aluno", "Expiração do plano", "Situação"]}>
          {data.alunos.map((a) => (
            <DataRow key={a.idMember}>
              <DataCell strong>{a.name}</DataCell>
              <DataCell>{formatDateBr(a.endedAt)}</DataCell>
              <DataCell>
                <StatusBadge status="Não renovou" tone="aviso" />
              </DataCell>
            </DataRow>
          ))}
        </DataTable>
      )}
    </div>
  );
}
