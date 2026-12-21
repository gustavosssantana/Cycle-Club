"use client";

import { useState } from "react";
import { Users } from "lucide-react";
import { api } from "../../lib/api";
import { useApiData } from "../../lib/useApiData";
import { todayIso, MODALIDADE_LABEL } from "../../lib/format";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { LinkButton } from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/Input";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { ErrorState, EmptyState } from "../../components/ui/Feedback";
import { SkeletonCards } from "../../components/ui/Skeleton";

interface Turma {
  sessionId: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  atividade: string;
  modalidade: string;
  capacidade: number;
  ocupadas: number;
  status: string;
  substituindo: boolean;
}

export default function MinhasTurmasPage() {
  const [data, setData] = useState(todayIso());
  const { data: resposta, loading, error, reload } = useApiData(() => api.get<{ turmas: Turma[] }>(`/professor/turmas?data=${data}`), [data]);

  return (
    <div>
      <PageHeader
        eyebrow="Professor"
        title="Minhas turmas"
        description="Suas aulas do dia (inclui aulas que você assumiu por substituição)."
      />

      <Field label="Data" htmlFor="data-turmas">
        <Input id="data-turmas" type="date" value={data} onChange={(e) => setData(e.target.value)} className="mb-6 max-w-xs" />
      </Field>

      {loading && <SkeletonCards />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && resposta?.turmas.length === 0 && <EmptyState title="Nenhuma turma nesse dia." />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {resposta?.turmas.map((turma) => (
          <Card key={turma.sessionId} className="border-l-[3px] border-l-destaque">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-destaque-texto">
                {MODALIDADE_LABEL[turma.modalidade] ?? turma.modalidade}
              </span>
              {turma.substituindo && <StatusBadge status="Substituição" tone="aviso" />}
            </div>
            <h2 className="mt-2.5 text-2xl font-bold text-texto">
              {turma.horaInicio} <span className="text-[1rem] font-normal text-texto-suave">– {turma.horaFim}</span>
            </h2>
            <p className="mt-1 text-sm text-texto-suave">{turma.atividade}</p>
            <p className="mt-3 flex items-center gap-2 text-xs text-texto-suave">
              <Users className="h-4 w-4" aria-hidden /> {turma.ocupadas}/{turma.capacidade} alunos
            </p>
            <LinkButton href={`/professor/turmas/${turma.sessionId}`} variant="secondary" className="mt-5 w-full">
              Abrir lista da aula
            </LinkButton>
          </Card>
        ))}
      </div>
    </div>
  );
}
