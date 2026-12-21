import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { addSpDays, parseSpDateAndTime, spStartOfToday } from "../../lib/datetime.js";

// Só sincroniza hoje + as próximas 2 semanas — não tem por que puxar
// histórico (já aconteceu, não muda mais) nem confiar que "sem filtro de
// data" do EVO devolve um conjunto limitado (não confirmado contra o EVO
// real ainda, ver bloqueio de permissão em DECISIONS.md).
const JANELA_DIAS_FUTUROS = 14;

export interface SincronizarAgendaResultado {
  criadas: number;
  atualizadas: number;
  ignoradas: number;
}

/**
 * OPCAO-B.md, item 3: copia a grade do EVO pro nosso banco — 1x por dia
 * (job agendado de madrugada, ver `jobs/sincronizacao.job.ts`) e sob
 * demanda (botão "Atualizar grade" na gestão). Depois disso, agenda e
 * mapa da sala nunca mais chamam o EVO (`agenda.service.ts` lê só do
 * nosso banco).
 *
 * Aulas cuja atividade ou professor ainda não estão cadastrados aqui são
 * ignoradas (não criamos `Activity`/`StaffUser` sozinhos a partir do EVO —
 * isso continua sendo decisão da gestão, em "Equipe" e no catálogo).
 */
export async function sincronizarAgenda(): Promise<SincronizarAgendaResultado> {
  const evoClient = getEvoClient();
  const unit = await prisma.unit.findFirstOrThrow();
  const todosOsSlots = await evoClient.getSchedule({});

  const inicio = spStartOfToday();
  const fim = addSpDays(inicio, JANELA_DIAS_FUTUROS);
  const slots = todosOsSlots.filter((slot) => {
    const data = parseSpDateAndTime(slot.date, "00:00");
    return data >= inicio && data < fim;
  });

  // MELHORIAS.md Fase 1: pré-carrega tudo em lote, em vez de 2-3 consultas
  // por slot dentro do loop (uma sincronização de 2 semanas tem dezenas de
  // slots — isso evitava só 2 chamadas ao EVO, mas gerava dezenas de
  // idas e voltas ao banco local pra nada).
  const [activities, teachers, existentes] = await Promise.all([
    prisma.activity.findMany({ where: { unitId: unit.id } }),
    prisma.staffUser.findMany({ where: { evoEmployeeId: { in: slots.map((s) => s.teacherId) } } }),
    prisma.classSession.findMany({ where: { evoConfigurationId: { in: slots.map((s) => s.idConfiguration) } } }),
  ]);
  const activityByEvoId = new Map(activities.map((a) => [a.evoActivityId, a]));
  const teacherByEvoId = new Map(teachers.map((t) => [t.evoEmployeeId, t]));
  const existingByConfigId = new Map(existentes.map((e) => [e.evoConfigurationId, e]));

  let criadas = 0;
  let atualizadas = 0;
  let ignoradas = 0;

  for (const slot of slots) {
    const activity = activityByEvoId.get(slot.idActivity);
    const teacher = teacherByEvoId.get(slot.teacherId);
    if (!activity || !teacher) {
      ignoradas++;
      continue;
    }

    const startsAt = parseSpDateAndTime(slot.date, slot.startTime);
    const endsAt = parseSpDateAndTime(slot.date, slot.endTime);

    const existing = existingByConfigId.get(slot.idConfiguration);
    if (existing) {
      await prisma.classSession.update({
        where: { id: existing.id },
        data: { activityId: activity.id, teacherId: teacher.id, startsAt, endsAt, capacity: slot.capacity },
      });
      atualizadas++;
    } else {
      await prisma.classSession.create({
        data: {
          unitId: unit.id,
          evoConfigurationId: slot.idConfiguration,
          activityId: activity.id,
          teacherId: teacher.id,
          startsAt,
          endsAt,
          capacity: slot.capacity,
          status: "AGENDADA",
        },
      });
      criadas++;
    }
  }

  return { criadas, atualizadas, ignoradas };
}
