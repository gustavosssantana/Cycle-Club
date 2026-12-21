"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { formatCents, formatDateBr } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { MetricCard } from "../../../../components/ui/MetricCard";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { DataTable, DataRow, DataCell } from "../../../../components/ui/DataTable";
import { ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";

interface Recebivel {
  id: string;
  amountCents: number;
  dueDate: string;
  status: string;
  member: { name: string; email: string };
}

const STATUS_LABEL: Record<string, string> = { PAGO: "Pago", PENDENTE: "Pendente", ATRASADO: "Em atraso" };

const FILTROS = [
  { value: "TODOS", label: "Todos" },
  { value: "PAGO", label: "Pagos" },
  { value: "PENDENTE", label: "Pendentes" },
  { value: "ATRASADO", label: "Em atraso" },
];

export default function RelatorioPagamentosPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const [filtro, setFiltro] = useState("TODOS");
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(
    () => api.get<{ pagos: Recebivel[]; inadimplentes: Recebivel[] }>(`/gestao/relatorios/pagamentos?${query}`),
    [query],
  );

  const todos = useMemo(() => {
    if (!data) return [];
    const pagos = data.pagos.map((r) => ({ ...r, status: "PAGO" }));
    return [...pagos, ...data.inadimplentes].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [data]);

  const filtrados = filtro === "TODOS" ? todos : todos.filter((r) => r.status === filtro);
  const totalEmAberto = data?.inadimplentes.reduce((s, r) => s + r.amountCents, 0) ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Pagamentos e inadimplentes"
        description="Acompanhe os pagamentos dos alunos e identifique inadimplência."
        action={<ExportButton path={`/gestao/relatorios/pagamentos/exportar?${query}`} filename="pagamentos.xlsx" />}
      />

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por status">
              {FILTROS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFiltro(f.value)}
                  aria-pressed={filtro === f.value}
                  className={clsx(
                    "min-h-control rounded-control border px-4 text-sm font-bold",
                    filtro === f.value ? "border-destaque bg-destaque text-[#140007]" : "border-borda text-texto-suave hover:border-destaque/60",
                  )}
                >
                  {f.label} ({f.value === "TODOS" ? todos.length : todos.filter((r) => r.status === f.value).length})
                </button>
              ))}
            </div>
            <MetricCard label={`${data.inadimplentes.length} inadimplentes`} value={formatCents(totalEmAberto)} tone="perigo" />
          </div>

          {filtrados.length === 0 && <EmptyState title="Nenhum pagamento nessa categoria." />}

          {filtrados.length > 0 && (
            <DataTable columns={["Aluno", "Valor", "Status", "Vencimento"]}>
              {filtrados.map((r) => (
                <DataRow key={r.id}>
                  <DataCell strong>{r.member.name}</DataCell>
                  <DataCell>{formatCents(r.amountCents)}</DataCell>
                  <DataCell>
                    <StatusBadge status={STATUS_LABEL[r.status] ?? r.status} />
                  </DataCell>
                  <DataCell>{formatDateBr(r.dueDate)}</DataCell>
                </DataRow>
              ))}
            </DataTable>
          )}
        </>
      )}
    </div>
  );
}
