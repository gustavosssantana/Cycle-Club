"use client";

import { useState } from "react";
import { CalendarDays, Star, Ticket } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatCents, formatDateBr, MODALIDADE_LABEL } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";
import { useToast } from "../../../components/ui/Toast";
import { Reveal } from "../../../components/ui/Reveal";

interface Evento {
  id: string;
  name: string;
  description: string | null;
  product: { priceCents: number };
  session: { startsAt: string; activity: { modality: string }; teacher: { name: string } };
}

interface Professor {
  id: string;
  name: string;
  role: string;
}

export default function EventosPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ eventos: Evento[] }>("/gestao/eventos-especiais"));
  const { data: equipe } = useApiData(() => api.get<{ equipe: Professor[] }>("/gestao/equipe"));
  const toast = useToast();

  const professores = equipe?.equipe.filter((p) => p.role === "PROFESSOR") ?? [];

  return (
    <div>
      <PageHeader eyebrow="Gestão" title="Eventos especiais" description="Crie experiências que saem da rotina." />

      {loading && <SkeletonCards cartoes={2} />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h2 className="mb-4 text-lg font-bold text-texto">Próximos eventos</h2>
          {!loading && !error && data?.eventos.length === 0 && <EmptyState title="Nenhum evento especial criado ainda." />}
          <div className="flex flex-col gap-4">
            {data?.eventos.map((evento, i) => (
              <Reveal key={evento.id} index={i} as={Card} className="border-destaque">
                <span className="text-xs font-bold uppercase tracking-wider text-realce">
                  {MODALIDADE_LABEL[evento.session.activity.modality] ?? evento.session.activity.modality}
                </span>
                <h3 className="mt-2 text-xl font-bold text-texto">{evento.name}</h3>
                <p className="mt-1 flex items-center gap-2 text-sm text-texto-suave">
                  <CalendarDays className="h-4 w-4" aria-hidden /> {formatDateBr(evento.session.startsAt)} · Professor(a) {evento.session.teacher.name}
                </p>
                {evento.description && <p className="mt-2 text-sm text-texto-suave">{evento.description}</p>}
                <p className="mt-3 flex items-center gap-2 text-2xl font-bold text-texto">
                  <Ticket className="h-5 w-5 text-destaque" aria-hidden /> {formatCents(evento.product.priceCents)}
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        <FormularioEvento
          professores={professores}
          onSuccess={() => {
            toast.show("Evento criado! Já aparece na loja do aluno.", "sucesso");
            reload();
          }}
        />
      </div>
    </div>
  );
}

function FormularioEvento({ professores, onSuccess }: { professores: Professor[]; onSuccess: () => void }) {
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [modalidade, setModalidade] = useState("BIKE");
  const [data, setData] = useState("");
  const [horaInicio, setHoraInicio] = useState("19:00");
  const [horaFim, setHoraFim] = useState("20:00");
  const [professorId, setProfessorId] = useState("");
  const [capacidade, setCapacidade] = useState(18);
  const [preco, setPreco] = useState(50);
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      await api.post("/gestao/eventos-especiais", {
        nome,
        descricao: descricao || undefined,
        modalidade,
        data,
        horaInicio,
        horaFim,
        professorId,
        capacidade,
        preco,
      });
      setNome("");
      setDescricao("");
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível criar o evento.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card>
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-texto">
        <Star className="h-5 w-5 text-realce" aria-hidden /> Criar aula temática
      </h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Nome do evento">
          <Input value={nome} onChange={(e) => setNome(e.target.value)} required placeholder="Ex.: Ride Neon" />
        </Field>
        <Field label="Descrição (opcional)">
          <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        </Field>
        <Field label="Modalidade">
          <Select value={modalidade} onChange={(e) => setModalidade(e.target.value)}>
            <option value="BIKE">Bike indoor</option>
            <option value="HIIT">HIIT</option>
            <option value="BOOTCAMP">Bootcamp</option>
            <option value="GYM">Gym</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Data">
            <Input type="date" value={data} onChange={(e) => setData(e.target.value)} required />
          </Field>
          <Field label="Horário">
            <Input type="time" value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} required />
          </Field>
        </div>
        <Field label="Horário de término">
          <Input type="time" value={horaFim} onChange={(e) => setHoraFim(e.target.value)} required />
        </Field>
        <Field label="Professor(a)">
          <Select value={professorId} onChange={(e) => setProfessorId(e.target.value)} required>
            <option value="">Selecione</option>
            {professores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ingresso (R$)">
            <Input type="number" min={0} value={preco} onChange={(e) => setPreco(Number(e.target.value))} required />
          </Field>
          <Field label="Limite de vagas">
            <Input type="number" min={1} value={capacidade} onChange={(e) => setCapacidade(Number(e.target.value))} required />
          </Field>
        </div>
        <Button type="submit" loading={loading}>
          Criar evento
        </Button>
      </form>
    </Card>
  );
}
