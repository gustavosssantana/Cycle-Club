import { prisma } from "../../lib/prisma.js";
import { addSpDays, formatSp, spStartOfToday, toSpTimeString } from "../../lib/datetime.js";

export interface EstatisticasDTO {
  aulasPorMes: Array<{ mes: string; quantidade: number }>;
  modalidadeFavorita: string | null;
  professorFavorito: string | null;
  horarioFavorito: string | null;
  totalHoras: number;
  totalAulas: number;
}

function maisFrequente(valores: string[]): string | null {
  if (valores.length === 0) return null;
  const contagem = new Map<string, number>();
  for (const v of valores) contagem.set(v, (contagem.get(v) ?? 0) + 1);
  return [...contagem.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

export async function estatisticasPessoais(memberId: string): Promise<EstatisticasDTO> {
  const bookings = await prisma.booking.findMany({
    where: { memberId, status: "PRESENTE" },
    include: { session: { include: { activity: true, teacher: true } } },
  });

  const hoje = spStartOfToday();
  const porMes = new Map<string, number>();
  for (let i = 11; i >= 0; i--) {
    const referencia = addSpDays(hoje, -30 * i);
    porMes.set(formatSp(referencia, "yyyy-MM"), 0);
  }
  for (const b of bookings) {
    const chave = formatSp(b.session.startsAt, "yyyy-MM");
    if (porMes.has(chave)) porMes.set(chave, (porMes.get(chave) ?? 0) + 1);
  }

  const totalMinutos = bookings.reduce((soma, b) => soma + (b.session.endsAt.getTime() - b.session.startsAt.getTime()) / 60_000, 0);

  return {
    aulasPorMes: [...porMes.entries()].map(([mes, quantidade]) => ({ mes, quantidade })),
    modalidadeFavorita: maisFrequente(bookings.map((b) => b.session.activity.modality)),
    professorFavorito: maisFrequente(bookings.map((b) => b.session.teacher.name)),
    horarioFavorito: maisFrequente(bookings.map((b) => toSpTimeString(b.session.startsAt))),
    totalHoras: Math.round((totalMinutos / 60) * 10) / 10,
    totalAulas: bookings.length,
  };
}
