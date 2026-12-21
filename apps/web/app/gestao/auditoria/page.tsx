"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateTimeBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Input } from "../../../components/ui/Input";
import { Avatar } from "../../../components/ui/Avatar";
import { Button } from "../../../components/ui/Button";
import { ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonTable } from "../../../components/ui/Skeleton";
import { DataTable, DataRow, DataCell } from "../../../components/ui/DataTable";

interface Registro {
  id: string;
  actorName: string;
  action: string;
  entity: string;
  description: string;
  createdAt: string;
}

interface AuditoriaResponse {
  registros: Registro[];
  temMais: boolean;
}

export default function AuditoriaPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<AuditoriaResponse>("/gestao/auditoria"));
  const [busca, setBusca] = useState("");
  const [registrosExtras, setRegistrosExtras] = useState<Registro[]>([]);
  const [pagina, setPagina] = useState(1);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [temMais, setTemMais] = useState(false);

  useEffect(() => {
    if (data) {
      setRegistrosExtras([]);
      setPagina(1);
      setTemMais(data.temMais);
    }
  }, [data]);

  async function carregarMais() {
    setCarregandoMais(true);
    try {
      const proxima = pagina + 1;
      const resultado = await api.get<AuditoriaResponse>(`/gestao/auditoria?pagina=${proxima}`);
      setRegistrosExtras((prev) => [...prev, ...resultado.registros]);
      setPagina(proxima);
      setTemMais(resultado.temMais);
    } finally {
      setCarregandoMais(false);
    }
  }

  const filtrados = useMemo(() => {
    const registros = [...(data?.registros ?? []), ...registrosExtras];
    const termo = busca.trim().toLowerCase();
    if (!termo) return registros;
    return registros.filter(
      (r) => r.actorName.toLowerCase().includes(termo) || r.description.toLowerCase().includes(termo) || r.action.toLowerCase().includes(termo),
    );
  }, [data, registrosExtras, busca]);

  return (
    <div>
      <PageHeader eyebrow="Gestão" title="Histórico de alterações" description="Registro das alterações realizadas na plataforma." />

      <div className="mb-5 max-w-sm">
        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pessoa ou ação"
          aria-label="Buscar alterações"
          className="pl-4"
        />
      </div>

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && filtrados.length === 0 && (
        <EmptyState title={busca ? "Nenhum registro encontrado." : "Nenhum registro de auditoria ainda."} />
      )}

      {filtrados.length > 0 && (
        <DataTable columns={["Data e hora", "Responsável", "Alteração"]}>
          {filtrados.map((r) => (
            <DataRow key={r.id}>
              <DataCell>{formatDateTimeBr(r.createdAt)}</DataCell>
              <DataCell>
                <div className="flex items-center gap-2.5 font-bold text-texto">
                  <Avatar name={r.actorName} size={28} />
                  {r.actorName}
                </div>
              </DataCell>
              <DataCell>{r.description}</DataCell>
            </DataRow>
          ))}
        </DataTable>
      )}

      {!busca && temMais && (
        <div className="mt-4 flex justify-center">
          <Button variant="secondary" loading={carregandoMais} onClick={carregarMais}>
            Carregar mais
          </Button>
        </div>
      )}
    </div>
  );
}
