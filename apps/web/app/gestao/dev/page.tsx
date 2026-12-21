"use client";

import { useState } from "react";
import { Mail, Radio, Server, Wifi } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateTimeBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Select, Textarea } from "../../../components/ui/Input";
import { Alert, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList, SkeletonStats } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { MetricCard } from "../../../components/ui/MetricCard";

interface EvoChamadas {
  usadas: number;
  limite: number;
  usadasNoMes: number;
  limiteNoMes: number;
  modo: "mock" | "live";
}

interface Email {
  id: string;
  toEmail: string;
  subject: string;
  template: string;
  bodyHtml: string;
  sentAt: string;
}

interface Job {
  id: string;
  name: string;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  summary: string | null;
  error: string | null;
}

interface WebhookEvt {
  id: string;
  eventType: string;
  simulated: boolean;
  processedAt: string | null;
  createdAt: string;
}

export default function DevPage() {
  const emailsQuery = useApiData(() => api.get<{ emails: Email[] }>("/gestao/dev/emails?limite=50"));
  const jobsQuery = useApiData(() => api.get<{ jobs: Job[] }>("/gestao/dev/jobs?limite=50"));
  const webhooksQuery = useApiData(() => api.get<{ eventos: WebhookEvt[] }>("/gestao/dev/webhooks"));
  const evoQuery = useApiData(() => api.get<EvoChamadas>("/gestao/dev/evo-chamadas"));

  const indisponivel = emailsQuery.error?.includes("não encontrada") || emailsQuery.error === "Rota não encontrada.";

  if (indisponivel) {
    return (
      <div>
        <PageHeader title="Dev" />
        <Alert tone="neutral">Essa área só está disponível com NODE_ENV=development.</Alert>
      </div>
    );
  }

  return (
    <div>
      <PageHeader eyebrow="Dev" title="Dev" description="Caixa de e-mails, simulador de webhooks e status dos jobs." />

      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
        <Wifi className="h-5 w-5 text-destaque" aria-hidden /> Chamadas ao EVO
      </h2>
      {evoQuery.loading && <SkeletonStats cartoes={3} />}
      {evoQuery.data && (
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <MetricCard
            label="Usadas hoje"
            value={`${evoQuery.data.usadas} / ${evoQuery.data.limite}`}
            hint={evoQuery.data.usadas >= evoQuery.data.limite ? "Limite diário atingido — novas chamadas são bloqueadas." : undefined}
            tone={evoQuery.data.usadas >= evoQuery.data.limite ? "perigo" : evoQuery.data.usadas >= evoQuery.data.limite * 0.8 ? "aviso" : "default"}
            icon={Wifi}
          />
          <MetricCard
            label="Usadas no mês"
            value={`${evoQuery.data.usadasNoMes} / ${evoQuery.data.limiteNoMes}`}
            hint="Limite mensal do plano gratuito — só informativo, não bloqueia (a trava é só diária)."
            tone={evoQuery.data.usadasNoMes >= evoQuery.data.limiteNoMes ? "perigo" : evoQuery.data.usadasNoMes >= evoQuery.data.limiteNoMes * 0.8 ? "aviso" : "default"}
            icon={Wifi}
          />
          <MetricCard label="Modo" value={evoQuery.data.modo === "live" ? "Live (API real)" : "Mock (dados locais)"} />
        </div>
      )}

      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
        <Radio className="h-5 w-5 text-destaque" aria-hidden /> Simulador de webhooks
      </h2>
      <SimuladorWebhook onDisparado={webhooksQuery.reload} />

      <h2 className="mb-3 mt-8 text-lg font-bold text-texto">Eventos de webhook</h2>
      {webhooksQuery.loading && <SkeletonList linhas={3} />}
      {!webhooksQuery.loading && webhooksQuery.data?.eventos.length === 0 && <EmptyState title="Nenhum evento ainda." />}
      <div className="mb-6 flex flex-col gap-2">
        {webhooksQuery.data?.eventos.slice(0, 20).map((e) => (
          <Card key={e.id} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-texto">
              {e.eventType} {e.simulated && <StatusBadge status="Simulado" tone="aviso" />}
            </span>
            <StatusBadge status={e.processedAt ? "Processado" : "Pendente"} />
          </Card>
        ))}
      </div>

      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
        <Server className="h-5 w-5 text-destaque" aria-hidden /> Status dos jobs
      </h2>
      {jobsQuery.loading && <SkeletonList linhas={3} />}
      {!jobsQuery.loading && jobsQuery.data?.jobs.length === 0 && <EmptyState title="Nenhum job rodou ainda." />}
      <div className="mb-6 flex flex-col gap-2">
        {jobsQuery.data?.jobs.slice(0, 20).map((j) => (
          <Card key={j.id} className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-texto">{j.name}</p>
              <p className="text-xs text-texto-suave">{j.summary ?? j.error ?? formatDateTimeBr(j.startedAt)}</p>
            </div>
            <StatusBadge status={j.status === "SUCESSO" ? "Sucesso" : j.status === "EXECUTANDO" ? "Executando" : "Erro"} />
          </Card>
        ))}
      </div>

      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
        <Mail className="h-5 w-5 text-destaque" aria-hidden /> Caixa de e-mails (dev)
      </h2>
      {emailsQuery.loading && <SkeletonList linhas={3} />}
      {!emailsQuery.loading && emailsQuery.data?.emails.length === 0 && <EmptyState title="Nenhum e-mail enviado ainda." />}
      <div className="flex flex-col gap-2">
        {emailsQuery.data?.emails.map((email) => (
          <details key={email.id} className="rounded-control border border-borda bg-base-elevated p-4">
            <summary className="cursor-pointer text-sm text-texto">
              <strong>{email.toEmail}</strong> — {email.subject}{" "}
              <span className="text-xs text-texto-suave">({formatDateTimeBr(email.sentAt)})</span>
            </summary>
            <div className="mt-3 rounded-control bg-base p-4 text-xs" dangerouslySetInnerHTML={{ __html: email.bodyHtml }} />
          </details>
        ))}
      </div>
    </div>
  );
}

function SimuladorWebhook({ onDisparado }: { onDisparado: () => void }) {
  const [eventType, setEventType] = useState("VENDA");
  const [payload, setPayload] = useState("{}");
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function disparar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setMensagem(null);
    setLoading(true);
    try {
      const parsedPayload = payload ? JSON.parse(payload) : {};
      await api.post("/gestao/dev/webhooks/simular", { eventType, payload: parsedPayload });
      setMensagem("Evento disparado.");
      onDisparado();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "JSON inválido ou erro ao disparar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="mb-6">
      <form onSubmit={disparar} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        {mensagem && <Alert tone="sucesso">{mensagem}</Alert>}
        <Field label="Tipo do evento">
          <Select value={eventType} onChange={(e) => setEventType(e.target.value)}>
            <option value="RESERVA">Reserva</option>
            <option value="VENDA">Venda</option>
            <option value="PRESENCA">Presença</option>
            <option value="CADASTRO">Cadastro</option>
          </Select>
        </Field>
        <Field label="Payload (JSON)" hint='Ex.: { "idSale": "..." } para confirmar um Pix pendente.'>
          <Textarea value={payload} onChange={(e) => setPayload(e.target.value)} className="min-h-20" />
        </Field>
        <Button type="submit" loading={loading} className="self-start">
          Disparar evento
        </Button>
      </form>
    </Card>
  );
}
