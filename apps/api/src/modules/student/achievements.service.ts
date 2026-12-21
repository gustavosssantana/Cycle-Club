import { prisma } from "../../lib/prisma.js";
import { addSpDays, formatSp, spStartOfToday } from "../../lib/datetime.js";

export interface ConquistasDTO {
  marcos: Array<{ milestone: number; conquistado: boolean; data?: string }>;
  sequenciaSemanas: number;
  totalAulasPresenca: number;
}

const MILESTONES = [10, 50, 100, 250, 500, 1000];

function isoWeekKey(date: Date): string {
  // "RRRR-II" = ano da semana ISO + numero da semana ISO (fuso SP).
  return formatSp(date, "RRRR-II");
}

export async function conquistas(memberId: string): Promise<ConquistasDTO> {
  const awards = await prisma.milestoneAward.findMany({ where: { memberId } });
  const awardedMap = new Map(awards.map((a) => [a.milestone, a.awardedAt]));

  const totalAulasPresenca = await prisma.booking.count({ where: { memberId, status: "PRESENTE" } });

  const presencas = await prisma.booking.findMany({
    where: { memberId, status: "PRESENTE" },
    include: { session: true },
  });
  const semanasComAula = new Set(presencas.map((p) => isoWeekKey(p.session.startsAt)));

  let sequenciaSemanas = 0;
  let cursor = spStartOfToday();
  while (semanasComAula.has(isoWeekKey(cursor))) {
    sequenciaSemanas += 1;
    cursor = addSpDays(cursor, -7);
  }

  return {
    marcos: MILESTONES.map((milestone) => ({
      milestone,
      conquistado: awardedMap.has(milestone),
      data: awardedMap.has(milestone) ? awardedMap.get(milestone)!.toISOString() : undefined,
    })),
    sequenciaSemanas,
    totalAulasPresenca,
  };
}
