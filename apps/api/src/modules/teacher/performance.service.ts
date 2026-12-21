import { prisma } from "../../lib/prisma.js";
import { formatSp } from "../../lib/datetime.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";
import { mediaComUmaDecimal, percentualComUmaDecimal } from "../../lib/occupancy.js";

export interface DesempenhoMesDTO {
  mes: string;
  lotacaoMediaPercent: number;
  avaliacaoMedia: number | null;
  totalAulas: number;
}

export async function meuDesempenho(staffId: string): Promise<DesempenhoMesDTO[]> {
  const sessions = await prisma.classSession.findMany({
    where: { OR: [{ teacherId: staffId }, { substituteTeacherId: staffId }], status: "FINALIZADA" },
    include: {
      _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } },
      ratings: true,
    },
  });

  const porMes = new Map<string, { lotacaoSum: number; aulas: number; notaSum: number; notaCount: number }>();
  for (const s of sessions) {
    const mes = formatSp(s.startsAt, "yyyy-MM");
    const entry = porMes.get(mes) ?? { lotacaoSum: 0, aulas: 0, notaSum: 0, notaCount: 0 };
    entry.lotacaoSum += s.capacity > 0 ? s._count.bookings / s.capacity : 0;
    entry.aulas += 1;
    for (const r of s.ratings) {
      entry.notaSum += r.nota;
      entry.notaCount += 1;
    }
    porMes.set(mes, entry);
  }

  return [...porMes.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([mes, e]) => ({
      mes,
      lotacaoMediaPercent: percentualComUmaDecimal(e.lotacaoSum, e.aulas),
      avaliacaoMedia: mediaComUmaDecimal(e.notaSum, e.notaCount),
      totalAulas: e.aulas,
    }));
}
