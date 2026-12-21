import { prisma } from "../../lib/prisma.js";
import { formatSp } from "../../lib/datetime.js";
import { resolvePeriodo } from "./period.js";
import type { PeriodoQuery } from "@cycle-club/shared";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";
import { mediaComUmaDecimal, percentualComUmaDecimal } from "../../lib/occupancy.js";

const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

async function sessionsNoPeriodo(unitId: string, periodo: PeriodoQuery) {
  const { de, ate } = resolvePeriodo(periodo);
  return prisma.classSession.findMany({
    where: { unitId, startsAt: { gte: de, lt: ate }, isSpecialEvent: false },
    include: {
      activity: true,
      teacher: true,
      _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } },
      ratings: true,
    },
  });
}

export interface PainelLotacaoDTO {
  porHorarioEDia: Array<{ diaSemana: string; hora: string; ocupacaoPercent: number; aulas: number }>;
  porModalidade: Array<{ modalidade: string; ocupacaoPercent: number; aulas: number }>;
  porProfessor: Array<{ professor: string; ocupacaoPercent: number; aulas: number }>;
}

function agrupaOcupacao<T>(
  sessions: Array<{ capacity: number; _count: { bookings: number } }>,
  keyFn: (i: number) => T,
): Array<{ chave: T; ocupacaoPercent: number; aulas: number }> {
  const grupos = new Map<string, { soma: number; aulas: number; chave: T }>();
  sessions.forEach((s, i) => {
    const chave = keyFn(i);
    const k = String(chave);
    const g = grupos.get(k) ?? { soma: 0, aulas: 0, chave };
    if (s.capacity > 0) g.soma += s._count.bookings / s.capacity;
    g.aulas += 1;
    grupos.set(k, g);
  });
  return [...grupos.values()].map((g) => ({ chave: g.chave, ocupacaoPercent: percentualComUmaDecimal(g.soma, g.aulas), aulas: g.aulas }));
}

export async function painelLotacao(unitId: string, periodo: PeriodoQuery): Promise<PainelLotacaoDTO> {
  const sessions = await sessionsNoPeriodo(unitId, periodo);

  const porHorarioEDia = agrupaOcupacao(sessions, (i) => {
    const s = sessions[i];
    return `${DIAS_SEMANA[Number(formatSp(s.startsAt, "i")) % 7]}|${formatSp(s.startsAt, "HH:mm")}`;
  }).map((g) => {
    const [diaSemana, hora] = String(g.chave).split("|");
    return { diaSemana, hora, ocupacaoPercent: g.ocupacaoPercent, aulas: g.aulas };
  });

  const porModalidade = agrupaOcupacao(sessions, (i) => sessions[i].activity.modality).map((g) => ({
    modalidade: String(g.chave),
    ocupacaoPercent: g.ocupacaoPercent,
    aulas: g.aulas,
  }));

  const porProfessor = agrupaOcupacao(sessions, (i) => sessions[i].teacher.name).map((g) => ({
    professor: String(g.chave),
    ocupacaoPercent: g.ocupacaoPercent,
    aulas: g.aulas,
  }));

  return { porHorarioEDia, porModalidade, porProfessor };
}

export interface MapaUsoSalaDTO {
  spotNumber: number;
  vezesEscolhida: number;
}

export async function mapaUsoSala(unitId: string, periodo: PeriodoQuery): Promise<MapaUsoSalaDTO[]> {
  const { de, ate } = resolvePeriodo(periodo);
  const grupos = await prisma.booking.groupBy({
    by: ["spotNumber"],
    where: {
      spotNumber: { not: null },
      status: { in: ACTIVE_BOOKING_STATUSES },
      session: { unitId, startsAt: { gte: de, lt: ate } },
    },
    _count: { spotNumber: true },
  });
  return grupos
    .map((g) => ({ spotNumber: g.spotNumber as number, vezesEscolhida: g._count.spotNumber }))
    .sort((a, b) => b.vezesEscolhida - a.vezesEscolhida);
}

export interface ComparativoModalidadeDTO {
  modalidade: string;
  aulas: number;
  ocupacaoPercent: number;
  avaliacaoMedia: number | null;
}

export async function comparativoModalidades(unitId: string, periodo: PeriodoQuery): Promise<ComparativoModalidadeDTO[]> {
  const sessions = await sessionsNoPeriodo(unitId, periodo);
  const porModalidade = new Map<string, { soma: number; aulas: number; notaSum: number; notaCount: number }>();

  for (const s of sessions) {
    const g = porModalidade.get(s.activity.modality) ?? { soma: 0, aulas: 0, notaSum: 0, notaCount: 0 };
    if (s.capacity > 0) g.soma += s._count.bookings / s.capacity;
    g.aulas += 1;
    for (const r of s.ratings) {
      g.notaSum += r.nota;
      g.notaCount += 1;
    }
    porModalidade.set(s.activity.modality, g);
  }

  return [...porModalidade.entries()].map(([modalidade, g]) => ({
    modalidade,
    aulas: g.aulas,
    ocupacaoPercent: percentualComUmaDecimal(g.soma, g.aulas),
    avaliacaoMedia: mediaComUmaDecimal(g.notaSum, g.notaCount),
  }));
}
