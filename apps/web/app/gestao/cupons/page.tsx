"use client";

import { useState } from "react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Select } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonTable } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { DataTable, DataRow, DataCell } from "../../../components/ui/DataTable";
import { useConfirm } from "../../../components/ui/ConfirmDialog";
import { useToast } from "../../../components/ui/Toast";

interface Cupom {
  id: string;
  code: string;
  type: string;
  value: number;
  validUntil: string;
  maxUses: number;
  usedCount: number;
  active: boolean;
}

export default function CuponsPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ cupons: Cupom[] }>("/gestao/cupons"));
  const { confirm, dialog } = useConfirm();
  const toast = useToast();

  function alternar(cupom: Cupom) {
    confirm({
      title: cupom.active ? `Desativar o cupom ${cupom.code}?` : `Ativar o cupom ${cupom.code}?`,
      danger: cupom.active,
      successMessage: cupom.active ? "Cupom desativado." : "Cupom ativado.",
      async onConfirm() {
        await api.put(`/gestao/cupons/${cupom.id}`, { ativo: !cupom.active });
        reload();
      },
    });
  }

  return (
    <div>
      <PageHeader eyebrow="Gestão" title="Cupons" description="Benefícios que movimentam novas reservas." />
      {dialog}

      {loading && <SkeletonTable />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card className="min-w-0">
          <h2 className="mb-4 text-lg font-bold text-texto">Cupons criados</h2>
          {!loading && !error && data?.cupons.length === 0 ? (
            <EmptyState title="Nenhum cupom criado ainda." />
          ) : (
            data && (
              <DataTable columns={["Código", "Desconto", "Validade", "Usos", "Status", "Ação"]}>
                {data.cupons.map((c) => (
                  <DataRow key={c.id}>
                    <DataCell strong>{c.code}</DataCell>
                    <DataCell>{c.type === "PERCENTUAL" ? `${c.value}%` : `R$ ${(c.value / 100).toFixed(2)}`}</DataCell>
                    <DataCell>{formatDateBr(c.validUntil)}</DataCell>
                    <DataCell>
                      {c.usedCount}/{c.maxUses}
                    </DataCell>
                    <DataCell>
                      <StatusBadge status={c.active ? "Ativo" : "Inativo"} />
                    </DataCell>
                    <DataCell>
                      <Button size="sm" variant="secondary" onClick={() => alternar(c)}>
                        {c.active ? "Desativar" : "Ativar"}
                      </Button>
                    </DataCell>
                  </DataRow>
                ))}
              </DataTable>
            )
          )}
        </Card>

        <FormularioCupom
          onSuccess={() => {
            toast.show("Cupom criado.", "sucesso");
            reload();
          }}
        />
      </div>
    </div>
  );
}

function FormularioCupom({ onSuccess }: { onSuccess: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [tipo, setTipo] = useState<"PERCENTUAL" | "VALOR_FIXO">("PERCENTUAL");
  const [valor, setValor] = useState(10);
  const [validoAte, setValidoAte] = useState("");
  const [limiteUso, setLimiteUso] = useState(100);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post("/gestao/cupons", { codigo, tipo, valor, validoAte, limiteUso });
      setCodigo("");
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível criar o cupom.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-4 text-lg font-bold text-texto">Criar cupom</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Código">
          <Input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} required placeholder="EXEMPLO10" />
        </Field>
        <Field label="Tipo de desconto">
          <Select value={tipo} onChange={(e) => setTipo(e.target.value as "PERCENTUAL" | "VALOR_FIXO")}>
            <option value="PERCENTUAL">Percentual (%)</option>
            <option value="VALOR_FIXO">Valor fixo (R$)</option>
          </Select>
        </Field>
        <Field label={tipo === "PERCENTUAL" ? "Percentual de desconto" : "Valor em reais"}>
          <Input type="number" min={0} value={valor} onChange={(e) => setValor(Number(e.target.value))} required />
        </Field>
        <Field label="Validade">
          <Input type="date" value={validoAte} onChange={(e) => setValidoAte(e.target.value)} required />
        </Field>
        <Field label="Limite de uso">
          <Input type="number" min={1} value={limiteUso} onChange={(e) => setLimiteUso(Number(e.target.value))} required />
        </Field>
        <Button type="submit" loading={loading}>
          Criar cupom
        </Button>
      </form>
    </Card>
  );
}
