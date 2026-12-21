"use client";

import { useMemo, useState } from "react";
import { addDays, format, startOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import { api } from "../../lib/api";
import { useApiData } from "../../lib/useApiData";
import { useSession } from "../../lib/session-context";
import { todayIso, STATUS_AULA_LABEL, nomeDaAula } from "../../lib/format";
import { PageHeader } from "../../components/ui/PageHeader";
import { ClassRow } from "../../components/ui/ClassRow";
import { LinkButton } from "../../components/ui/Button";
import { ErrorState, EmptyState } from "../../components/ui/Feedback";
import { SkeletonCards } from "../../components/ui/Skeleton";
import { Reveal } from "../../components/ui/Reveal";
import { FundoStudio } from "../../components/ui/FundoStudio";
import { StreakBanner } from "../../components/ui/StreakBanner";

interface AgendaItem {
  sessionId: string;
  modalidade: string;
  atividade: string;
  professor: string;
  horaInicio: string;
  horaFim: string;
  capacidade: number;
  ocupadas: number;
  status: "ABERTA" | "LOTADA" | "FINALIZADA" | "CANCELADA";
  tema?: string;
}

/**
 * REDESIGN-2.md item 4: o Cycle Club Overall é só indoor cycling — os
 * filtros de outras modalidades (HIIT/Bootcamp/Gym, que pertencem à Overall
 * Sports como um todo) saem daqui. A agenda do aluno sempre busca só bike.
 */
export default function AgendaPage() {
  const { user } = useSession();
  const [data, setData] = useState(todayIso());
  const [weekOffset, setWeekOffset] = useState(0);

  const weekDays = useMemo(() => {
    const start = addDays(startOfWeek(new Date(`${todayIso()}T12:00:00`), { weekStartsOn: 1 }), weekOffset * 7);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [weekOffset]);

  const { data: resposta, loading, error, reload } = useApiData(
    () =>
      api.get<{ itens: AgendaItem[]; temAgendaCadastrada: boolean; preLancamento: boolean; inauguracaoEm: string }>(
        `/aluno/agenda?data=${data}&modalidade=BIKE`,
      ),
    [data],
  );
  const { data: conquistas } = useApiData(() => api.get<{ sequenciaSemanas: number }>("/aluno/conquistas"));

  return (
    <div className="relative">
      <FundoStudio variante="discreta" />
      <PageHeader
        eyebrow="Seu ritmo, sua evolução"
        title={user ? `Olá, ${user.nome.split(" ")[0]}.` : "Agenda do aluno"}
        description="Confira as aulas da semana, escolha sua vaga e pedale com a gente."
      />

      {conquistas && <StreakBanner semanas={conquistas.sequenciaSemanas} />}

      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold capitalize text-texto">{format(weekDays[0], "MMMM yyyy", { locale: ptBR })}</h2>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Semana anterior"
            onClick={() => setWeekOffset((w) => w - 1)}
            className="flex min-h-touch min-w-touch items-center justify-center rounded-control border border-borda text-texto-suave hover:border-destaque hover:text-texto"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Próxima semana"
            onClick={() => setWeekOffset((w) => w + 1)}
            className="flex min-h-touch min-w-touch items-center justify-center rounded-control border border-borda text-texto-suave hover:border-destaque hover:text-texto"
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-7 gap-2">
        {weekDays.map((day) => {
          const iso = format(day, "yyyy-MM-dd");
          const active = iso === data;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setData(iso)}
              aria-pressed={active}
              className={clsx(
                "flex min-h-[72px] flex-col items-center justify-center gap-1 rounded-control border text-xs transition",
                active ? "border-destaque bg-destaque text-[#140007]" : "border-borda bg-base-elevated text-texto-suave hover:border-destaque/60",
              )}
            >
              {format(day, "EEE", { locale: ptBR }).replace(".", "")}
              <strong className={clsx("text-lg", active ? "text-[#140007]" : "text-texto")}>{format(day, "dd")}</strong>
            </button>
          );
        })}
      </div>

      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-texto-suave">
        Aulas de {format(new Date(`${data}T12:00:00`), "EEEE, d 'de' MMMM", { locale: ptBR })}
      </h2>

      {loading && <SkeletonCards />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && resposta?.itens.length === 0 && resposta.preLancamento && (
        <EmptyState
          illustration="bike"
          title="Reservas abrem na inauguração"
          description={`Reservas abrem na inauguração, ${format(new Date(`${resposta.inauguracaoEm}T12:00:00`), "d 'de' MMMM", { locale: ptBR })}.`}
        />
      )}
      {!loading && !error && resposta?.itens.length === 0 && !resposta.preLancamento && resposta.temAgendaCadastrada && (
        <EmptyState illustration="bike" title="Nenhuma aula nesse dia — bora pedalar amanhã?" description="Tente outro dia da semana." />
      )}
      {!loading && !error && resposta?.itens.length === 0 && !resposta.preLancamento && !resposta.temAgendaCadastrada && (
        <EmptyState
          illustration="bike"
          title="Em breve a grade de aulas"
          description="Ainda estamos montando a grade completa de horários. Volte em breve!"
        />
      )}

      {!loading && !error && resposta && resposta.itens.length > 0 && (
        <div className="flex flex-col gap-3">
          {resposta.itens.map((item, i) => {
            const finalizada = item.status === "FINALIZADA" || item.status === "CANCELADA";
            const lotada = item.status === "LOTADA";
            return (
              <Reveal key={item.sessionId} index={i} stepMs={30}>
                <ClassRow
                  time={item.horaInicio}
                  durationMin={minutesBetween(item.horaInicio, item.horaFim)}
                  title={nomeDaAula(item)}
                  professorName={item.professor}
                  vagas={lotada ? undefined : Math.max(0, item.capacidade - item.ocupadas)}
                  lotada={lotada}
                  finalizada={finalizada}
                  statusLabel={finalizada ? (STATUS_AULA_LABEL[item.status] ?? item.status) : undefined}
                  actions={
                    <LinkButton
                      href={`/aluno/agenda/${item.sessionId}`}
                      variant={lotada ? "secondary" : "primary"}
                      size="sm"
                      className="shrink-0"
                    >
                      {lotada ? "Entrar na lista de espera" : "Escolher vaga"}
                    </LinkButton>
                  }
                />
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}

function minutesBetween(start: string, end: string): number {
  const [h1, m1] = start.split(":").map(Number);
  const [h2, m2] = end.split(":").map(Number);
  return h2 * 60 + m2 - (h1 * 60 + m1);
}
