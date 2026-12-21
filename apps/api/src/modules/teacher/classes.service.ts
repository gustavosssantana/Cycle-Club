import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { parseSpDateAndTime, toSpDateString, toSpTimeString } from "../../lib/datetime.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";

export interface MinhaTurmaDTO {
  sessionId: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  atividade: string;
  modalidade: string;
  capacidade: number;
  ocupadas: number;
  status: string;
  substituindo: boolean;
}

export async function minhasTurmas(staffId: string, data?: string): Promise<MinhaTurmaDTO[]> {
  const where: Record<string, unknown> = { OR: [{ teacherId: staffId }, { substituteTeacherId: staffId }] };
  if (data) {
    const inicio = parseSpDateAndTime(data, "00:00");
    const fim = parseSpDateAndTime(data, "23:59");
    where.startsAt = { gte: inicio, lte: fim };
  }

  const sessions = await prisma.classSession.findMany({
    where,
    include: { activity: true, _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } } },
    orderBy: { startsAt: "asc" },
  });

  return sessions.map((s) => ({
    sessionId: s.id,
    data: toSpDateString(s.startsAt),
    horaInicio: toSpTimeString(s.startsAt),
    horaFim: toSpTimeString(s.endsAt),
    atividade: s.activity.name,
    modalidade: s.activity.modality,
    capacidade: s.capacity,
    ocupadas: s._count.bookings,
    status: s.status,
    substituindo: s.substituteTeacherId === staffId,
  }));
}

/** Lista os outros professores da mesma unidade — usado para escolher substituto. */
export async function listarColegas(staffId: string) {
  const eu = await prisma.staffUser.findUniqueOrThrow({ where: { id: staffId } });
  return prisma.staffUser.findMany({
    where: { unitId: eu.unitId, role: "PROFESSOR", active: true, id: { not: staffId } },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export async function assertTeacherOwnsSession(staffId: string, sessionId: string) {
  const session = await prisma.classSession.findUnique({ where: { id: sessionId } });
  if (!session) throw AppError.naoEncontrado("Aula não encontrada.");
  if (session.teacherId !== staffId && session.substituteTeacherId !== staffId) {
    throw AppError.naoAutorizado("Essa aula não é sua.");
  }
  return session;
}
