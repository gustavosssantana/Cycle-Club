"use client";

import { useState } from "react";
import { CalendarDays, Clock } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useApiData } from "../../lib/useApiData";
import { todayIso, MODALIDADE_LABEL } from "../../lib/format";
import { PublicNav } from "../../components/layout/PublicNav";
import { PublicFooter } from "../../components/layout/PublicFooter";
import { Card } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../components/ui/Feedback";
import { SkeletonCards } from "../../components/ui/Skeleton";

interface AgendaItem {
  sessionId: string;
  modalidade: string;
  atividade: string;
  professor: string;
  horaInicio: string;
  horaFim: string;
  capacidade: number;
  ocupadas: number;
}

export default function ExperimentalPage() {
  const [data, setData] = useState(todayIso());
  const { data: resposta, loading, error, reload } = useApiData(() => api.get<{ itens: AgendaItem[] }>(`/experimental/agenda?data=${data}`), [data]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [concluido, setConcluido] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:px-0">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Sua primeira aula</p>
        <h1 className="mt-3 text-2xl font-bold text-texto sm:text-3xl">Agende sua aula experimental gratuita</h1>
        <p className="mt-1 text-sm text-texto-suave">Sem compromisso, sem login. Escolha o dia e a aula.</p>

        {concluido ? (
          <Alert tone="sucesso">
            Aula experimental agendada! Você vai receber um e-mail com os detalhes. Até breve! 🚴
          </Alert>
        ) : sessionId ? (
          <FormularioAgendamento sessionId={sessionId} onVoltar={() => setSessionId(null)} onConcluido={() => setConcluido(true)} />
        ) : (
          <>
            <Field label="Data" htmlFor="data-experimental">
              <Input id="data-experimental" type="date" value={data} onChange={(e) => setData(e.target.value)} className="mt-6 max-w-xs" />
            </Field>

            <div className="mt-6">
              {loading && <SkeletonCards cartoes={2} />}
              {error && <ErrorState message={error} onRetry={reload} />}
              {!loading && !error && resposta?.itens.length === 0 && (
                <EmptyState title="Nenhuma aula disponível nesse dia." description="Tente escolher outra data." />
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {resposta?.itens.map((item) => (
                <Card key={item.sessionId} className="border-l-[3px] border-l-destaque">
                  <span className="text-xs font-bold uppercase tracking-wider text-destaque-texto">
                    {MODALIDADE_LABEL[item.modalidade] ?? item.modalidade}
                  </span>
                  <p className="mt-2 text-lg font-bold text-texto">{item.atividade}</p>
                  <p className="mt-2 flex items-center gap-2 text-sm text-texto-suave">
                    <Clock className="h-4 w-4" aria-hidden /> {item.horaInicio} – {item.horaFim}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-texto-suave">
                    <CalendarDays className="h-4 w-4" aria-hidden /> Professor(a) {item.professor}
                  </p>
                  <Button className="mt-4 w-full" onClick={() => setSessionId(item.sessionId)}>
                    Agendar
                  </Button>
                </Card>
              ))}
            </div>
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

function FormularioAgendamento({ sessionId, onVoltar, onConcluido }: { sessionId: string; onVoltar: () => void; onConcluido: () => void }) {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post("/experimental/agendar", { nome, email, telefone, sessionId });
      onConcluido();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível agendar. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="mt-6">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Nome completo">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus autoComplete="name" />
        </Field>
        <Field label="E-mail">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Field>
        <Field label="Telefone com DDD">
          <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} required placeholder="(11) 99999-9999" autoComplete="tel" />
        </Field>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onVoltar}>
            Voltar
          </Button>
          <Button type="submit" loading={loading} className="flex-1">
            Confirmar agendamento
          </Button>
        </div>
      </form>
    </Card>
  );
}
