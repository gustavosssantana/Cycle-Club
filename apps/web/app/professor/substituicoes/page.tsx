"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateTimeBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { useToast } from "../../../components/ui/Toast";
import { Reveal } from "../../../components/ui/Reveal";

interface Substituicao {
  id: string;
  status: string;
  motivo: string;
  createdAt: string;
  session: { activity: { name: string } };
  requestedBy: { name: string };
  substituteTeacher: { name: string };
}

interface Colega {
  id: string;
  name: string;
}

export default function SubstituicoesPage() {
  const searchParams = useSearchParams();
  const { data, loading, error, reload } = useApiData(() => api.get<{ substituicoes: Substituicao[] }>("/professor/substituicoes"));
  const { data: colegas } = useApiData(() => api.get<{ colegas: Colega[] }>("/professor/colegas"));
  const toast = useToast();

  const [sessionId, setSessionId] = useState(searchParams.get("sessionId") ?? "");
  const [professorSubstitutoId, setProfessorSubstitutoId] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loadingForm, setLoadingForm] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoadingForm(true);
    try {
      await api.post("/professor/substituicoes", { sessionId, professorSubstitutoId, motivo });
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
      <PageHeader eyebrow="Professor" title="Pedir substituição" description="Peça para outro professor assumir a aula." />

      <Card className="mb-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {erro && <Alert tone="perigo">{erro}</Alert>}
          <Field label="ID da aula">
            <Input value={sessionId} onChange={(e) => setSessionId(e.target.value)} required />
          </Field>
          <Field label="Professor substituto">
            <Select value={professorSubstitutoId} onChange={(e) => setProfessorSubstitutoId(e.target.value)} required>
              <option value="">Selecione</option>
              {colegas?.colegas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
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
      {!loading && !error && data?.substituicoes.length === 0 && <EmptyState title="Nenhum pedido ainda." />}

      <div className="flex flex-col gap-3">
        {data?.substituicoes.map((s, i) => (
          <Reveal key={s.id} index={i} as={Card} stepMs={30} className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-texto">{s.session.activity.name}</p>
              <p className="text-xs text-texto-suave">
                {s.requestedBy.name} → {s.substituteTeacher.name}
              </p>
              <p className="text-xs text-texto-suave">{formatDateTimeBr(s.createdAt)}</p>
            </div>
            <StatusBadge status={s.status === "PENDENTE" ? "Aguardando" : s.status === "APROVADO" ? "Aprovado" : "Recusado"} />
          </Reveal>
        ))}
      </div>
    </div>
  );
}
