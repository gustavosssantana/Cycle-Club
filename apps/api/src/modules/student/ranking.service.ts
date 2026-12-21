import { prisma } from "../../lib/prisma.js";
import { formatSp, spDateTime, spStartOfToday } from "../../lib/datetime.js";

export interface RankingItemDTO {
  memberId: string;
  nome: string;
  aulas: number;
}

export async function rankingDoMes(unitId: string): Promise<RankingItemDTO[]> {
  const hoje = spStartOfToday();
  const inicioMes = spDateTime(Number(formatSp(hoje, "yyyy")), Number(formatSp(hoje, "MM")), 1);

  const members = await prisma.member.findMany({
    where: { unitId, appearInRanking: true, active: true },
    include: { bookings: { where: { status: "PRESENTE", session: { startsAt: { gte: inicioMes } } } } },
  });

  return members
    .map((m) => ({ memberId: m.id, nome: m.name, aulas: m.bookings.length }))
    .filter((m) => m.aulas > 0)
    .sort((a, b) => b.aulas - a.aulas)
    .slice(0, 20);
}

export async function atualizarPreferenciaRanking(memberId: string, aparecer: boolean): Promise<void> {
  await prisma.member.update({ where: { id: memberId }, data: { appearInRanking: aparecer } });
}

/** Preferência atual do aluno, para a tela pré-carregar o Switch já no estado salvo. */
export async function minhaPreferenciaRanking(memberId: string): Promise<boolean> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId }, select: { appearInRanking: true } });
  return member.appearInRanking;
}
