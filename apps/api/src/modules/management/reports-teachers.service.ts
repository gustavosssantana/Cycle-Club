import type { PeriodoQuery } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { resolvePeriodo } from "./period.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";
import { mediaComUmaDecimal, percentualComUmaDecimal } from "../../lib/occupancy.js";

export interface DesempenhoProfessorDTO {
  professorId: string;
  nome: string;
  aulas: number;
  ocupacaoMediaPercent: number;
  avaliacaoMedia: number | null;
}

export async function desempenhoProfessores(unitId: string, periodo: PeriodoQuery): Promise<DesempenhoProfessorDTO[]> {
  const { de, ate } = resolvePeriodo(periodo);

  const professores = await prisma.staffUser.findMany({ where: { unitId, role: "PROFESSOR" } });
  const sessions = await prisma.classSession.findMany({
    where: { unitId, startsAt: { gte: de, lt: ate }, isSpecialEvent: false },
    include: { _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } }, ratings: true },
  });

  return professores.map((professor) => {
    const minhasSessoes = sessions.filter((s) => s.teacherId === professor.id || s.substituteTeacherId === professor.id);
    const soma = minhasSessoes.reduce((acc, s) => acc + (s.capacity > 0 ? s._count.bookings / s.capacity : 0), 0);
    const notas = minhasSessoes.flatMap((s) => s.ratings.map((r) => r.nota));

    return {
      professorId: professor.id,
      nome: professor.name,
      aulas: minhasSessoes.length,
      ocupacaoMediaPercent: percentualComUmaDecimal(soma, minhasSessoes.length),
      avaliacaoMedia: mediaComUmaDecimal(notas.reduce((a, b) => a + b, 0), notas.length),
    };
  });
}
