import { prisma } from "../../lib/prisma.js";
import { formatSp, spStartOfToday, toSpTimeString } from "../../lib/datetime.js";
import { conquistas } from "./achievements.service.js";

export interface MeuMesDTO {
  nome: string;
  /** AAAA-MM do mês em questão — o front formata o nome do mês localizado. */
  mesReferencia: string;
  aulas: number;
  minutos: number;
  /**
   * Estimativa "de boa vontade", não um cálculo de calorimetria: ~0,45km por
   * minuto pedalado em ritmo de aula indoor (~20km numa aula de 45min),
   * registrado como decisão em DECISIONS.md — é um número pra celebrar o
   * mês, não um dado médico.
   */
  kmEstimado: number;
  bikeFavorita: number | null;
  horarioFavorito: string | null;
  professorFavorito: string | null;
  sequenciaSemanas: number;
}

const KM_POR_MINUTO = 0.45;

function maisFrequente<T>(valores: T[]): T | null {
  if (valores.length === 0) return null;
  const contagem = new Map<T, number>();
  for (const v of valores) contagem.set(v, (contagem.get(v) ?? 0) + 1);
  return [...contagem.entries()].sort((a, b) => b[1] - a[1])[0][0];
}

export async function meuMes(memberId: string): Promise<MeuMesDTO> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  const hoje = spStartOfToday();
  const inicioDoMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);

  const bookings = await prisma.booking.findMany({
    where: { memberId, status: "PRESENTE", session: { startsAt: { gte: inicioDoMes } } },
    include: { session: { include: { teacher: true } } },
  });

  const minutos = bookings.reduce((soma, b) => soma + (b.session.endsAt.getTime() - b.session.startsAt.getTime()) / 60_000, 0);
  const { sequenciaSemanas } = await conquistas(memberId);

  return {
    nome: member.name,
    mesReferencia: formatSp(hoje, "yyyy-MM"),
    aulas: bookings.length,
    minutos: Math.round(minutos),
    kmEstimado: Math.round(minutos * KM_POR_MINUTO),
    bikeFavorita: maisFrequente(bookings.map((b) => b.spotNumber).filter((n): n is number => n != null)),
    horarioFavorito: maisFrequente(bookings.map((b) => toSpTimeString(b.session.startsAt))),
    professorFavorito: maisFrequente(bookings.map((b) => b.session.teacher.name)),
    sequenciaSemanas,
  };
}
