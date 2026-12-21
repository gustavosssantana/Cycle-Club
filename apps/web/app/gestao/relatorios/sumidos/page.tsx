"use client";

import { useState } from "react";
import clsx from "clsx";
import { Send } from "lucide-react";
import { api, ApiError } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { formatDateBr } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Button } from "../../../../components/ui/Button";
import { Alert, ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { StatusBadge } from "../../../../components/ui/StatusBadge";
import { DataTable, DataRow, DataCell } from "../../../../components/ui/DataTable";
import { ExportButton } from "../../../../components/reports/ExportButton";

interface AlunoSumido {
  memberId: string;
  nome: string;
  email: string;
  diasSemAula: number | null;
  ultimaAula: string | null;
}

export default function RelatorioSumidosPage() {
  const [dias, setDias] = useState(15);
  const { data, loading, error, reload } = useApiData(() => api.get<{ alunos: AlunoSumido[] }>(`/gestao/relatorios/sumidos?dias=${dias}`), [dias]);
  const [enviando, setEnviando] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviados, setEnviados] = useState<Set<string>>(new Set());

  async function enviarCupom(memberId: string) {
    setErro(null);
    setEnviando(memberId);
    try {
      await api.post(`/gestao/relatorios/sumidos/${memberId}/cupom-volta`);
      setEnviados((prev) => new Set(prev).add(memberId));
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar o cupom.");
    } finally {
      setEnviando(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Alunos sumidos"
        description="Reconecte os alunos à energia do estúdio."
        action={<ExportButton path={`/gestao/relatorios/sumidos/exportar?dias=${dias}`} filename="alunos-sumidos.xlsx" />}
      />

      <div className="mb-5 flex items-center gap-3">
        <span className="text-sm font-bold text-texto">Sem treinar há</span>
        <div className="flex gap-2" role="group" aria-label="Filtrar por dias sem treinar">
          {[15, 30].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDias(d)}
              aria-pressed={dias === d}
              className={clsx(
                "min-h-control rounded-control border px-4 text-sm font-bold",
                dias === d ? "border-destaque bg-destaque text-[#140007]" : "border-borda text-texto-suave hover:border-destaque/60",
              )}
            >
              {d} dias
            </button>
          ))}
        </div>
      </div>

      {erro && (
        <div className="mb-4">
          <Alert tone="perigo">{erro}</Alert>
        </div>
      )}

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.alunos.length === 0 && <EmptyState title="Nenhum aluno sumido nesse critério." />}

      {data && data.alunos.length > 0 && (
        <DataTable columns={["Aluno", "Sem aula há", "Última aula", "Ação"]}>
          {data.alunos.map((a) => (
            <DataRow key={a.memberId}>
              <DataCell strong>{a.nome}</DataCell>
              <DataCell>{a.diasSemAula == null || a.diasSemAula === Infinity ? "—" : `${a.diasSemAula} dias`}</DataCell>
              <DataCell>{a.ultimaAula ? formatDateBr(a.ultimaAula) : "Nunca teve aula"}</DataCell>
              <DataCell>
                {enviados.has(a.memberId) ? (
                  <StatusBadge status="Cupom enviado" />
                ) : (
                  <Button size="sm" loading={enviando === a.memberId} onClick={() => enviarCupom(a.memberId)}>
                    <Send className="h-3.5 w-3.5" aria-hidden /> Enviar cupom de volta
                  </Button>
                )}
              </DataCell>
            </DataRow>
          ))}
        </DataTable>
      )}
    </div>
  );
}
