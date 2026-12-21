import { prisma } from "../../lib/prisma.js";
import { toSpTimeString } from "../../lib/datetime.js";

export interface TelaoBikeDTO {
  number: number;
  row: number;
  col: number;
  isProfessorSpot: boolean;
  inMaintenance: boolean;
  primeiroNome: string | null;
}

export interface TelaoDTO {
  agoraIso: string;
  sessao: {
    sessionId: string;
    atividade: string;
    professor: string;
    horaInicio: string;
    horaFim: string;
    tema: string | null;
    playlistUrl: string | null;
    segundosParaComecar: number;
    jaComecou: boolean;
  } | null;
  bikes: TelaoBikeDTO[];
}

const ACTIVE_BOOKING_STATUSES = ["RESERVADA", "PRESENTE"];

/**
 * REDESIGN-4.md item 5(d): "Modo Telão" — tela cheia pro estúdio, pensada
 * pra ficar num monitor/TV na recepção. Mostra só o PRIMEIRO NOME de quem
 * reservou (nunca o nome completo, LGPD básico — é uma tela pública) e
 * atualiza sozinha (o front repete a chamada, ver `app/gestao/telao/page.tsx`).
 */
export async function telao(unitId: string): Promise<TelaoDTO> {
  const agora = new Date();

  const sessao = await prisma.classSession.findFirst({
    where: {
      unitId,
      status: "AGENDADA",
      activity: { modality: "BIKE" },
      endsAt: { gte: agora },
    },
    include: { activity: true, teacher: true, substituteTeacher: true },
    orderBy: { startsAt: "asc" },
  });

  if (!sessao) {
    return { agoraIso: agora.toISOString(), sessao: null, bikes: [] };
  }

  const [bookings, roomSpots] = await Promise.all([
    prisma.booking.findMany({
      where: { sessionId: sessao.id, status: { in: ACTIVE_BOOKING_STATUSES }, spotNumber: { not: null } },
      include: { member: true },
    }),
    prisma.roomSpot.findMany({ where: { unitId, visible: true }, orderBy: { number: "asc" } }),
  ]);

  const nomePorSpot = new Map(
    bookings.map((b) => [b.spotNumber, (b.member?.name ?? b.guestName ?? "Convidado").split(" ")[0]]),
  );

  const bikes: TelaoBikeDTO[] = roomSpots.map((spot) => ({
    number: spot.number,
    row: spot.row,
    col: spot.col,
    isProfessorSpot: spot.isProfessorSpot,
    inMaintenance: spot.inMaintenance,
    primeiroNome: nomePorSpot.get(spot.number) ?? null,
  }));

  return {
    agoraIso: agora.toISOString(),
    sessao: {
      sessionId: sessao.id,
      atividade: sessao.activity.name,
      professor: (sessao.substituteTeacher ?? sessao.teacher).name,
      horaInicio: toSpTimeString(sessao.startsAt),
      horaFim: toSpTimeString(sessao.endsAt),
      tema: sessao.theme,
      playlistUrl: sessao.playlistUrl,
      segundosParaComecar: Math.round((sessao.startsAt.getTime() - agora.getTime()) / 1000),
      jaComecou: sessao.startsAt.getTime() <= agora.getTime(),
    },
    bikes,
  };
}
