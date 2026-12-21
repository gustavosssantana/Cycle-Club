"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateTimeBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Textarea } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { useToast } from "../../../components/ui/Toast";
import { Reveal } from "../../../components/ui/Reveal";

interface Ajuste {
  id: string;
  status: string;
  motivo: string;
  novoHorarioInicio: string | null;
  createdAt: string;
  session: { activity: { name: string } };
}

export default function AjustesPage() {
  const searchParams = useSearchParams();
  const { data, loading, error, reload } = useApiData(() => api.get<{ ajustes: Ajuste[] }>("/professor/ajustes-horario"));
  const toast = useToast();

  const [sessionId, setSessionId] = useState(searchParams.get("sessionId") ?? "");
  const [novaData, setNovaData] = useState("");
  const [novoHorarioInicio, setNovoHorarioInicio] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loadingForm, setLoadingForm] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoadingForm(true);
    try {
      await api.post("/professor/ajustes-horario", {
        sessionId,
        novaData: novaData || undefined,
        novoHorarioInicio: novoHorarioInicio || undefined,
        motivo,
      });
      toast.show("Pedido enviado para a gestão aprovar.", "sucesso");
      setMotivo("");
      reload();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar o pedido.");
    } finally {
      setLoadingForm(false);
    }
  }

  return (
    <div>
      <PageHeader eyebrow="Professor" title="Pedir ajuste de horário" description="A gestão precisa aprovar antes da mudança valer." />

      <Card className="mb-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {erro && <Alert tone="perigo">{erro}</Alert>}
          <Field label="ID da aula" hint="Copiado automaticamente quando você vem da tela da turma.">
            <Input value={sessionId} onChange={(e) => setSessionId(e.target.value)} required />
          </Field>
          <Field label="Nova data (opcional)">
            <Input type="date" value={novaData} onChange={(e) => setNovaData(e.target.value)} />
          </Field>
          <Field label="Novo horário de início (opcional)">
            <Input type="time" value={novoHorarioInicio} onChange={(e) => setNovoHorarioInicio(e.target.value)} />
          </Field>
          <Field label="Motivo">
            <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} required />
          </Field>
          <Button type="submit" loading={loadingForm} className="self-start">
            Enviar pedido
          </Button>
        </form>
      </Card>

      <h2 className="mb-3 text-lg font-bold text-texto">Meus pedidos</h2>
      {loading && <SkeletonList linhas={3} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.ajustes.length === 0 && <EmptyState title="Nenhum pedido ainda." />}

      <div className="flex flex-col gap-3">
        {data?.ajustes.map((a, i) => (
          <Reveal key={a.id} index={i} as={Card} stepMs={30} className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-texto">{a.session.activity.name}</p>
              <p className="text-xs text-texto-suave">{a.motivo}</p>
              <p className="text-xs text-texto-suave">{formatDateTimeBr(a.createdAt)}</p>
            </div>
            <StatusBadge status={a.status === "PENDENTE" ? "Aguardando" : a.status === "APROVADO" ? "Aprovado" : "Recusado"} />
          </Reveal>
        ))}
      </div>
    </div>
  );
}
