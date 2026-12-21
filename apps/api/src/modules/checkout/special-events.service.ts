import type { CriarEventoEspecialInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { parseSpDateAndTime } from "../../lib/datetime.js";
import { nextEvoConfigurationId, nextEvoMembershipId } from "./ids.js";

// So nome/e-mail do professor — nunca o StaffUser inteiro, que traz passwordHash.
const TEACHER_PUBLICO = { select: { id: true, name: true, email: true } } as const;

export async function criarEventoEspecial(unitId: string, createdById: string, input: CriarEventoEspecialInput) {
  const activity = await prisma.activity.findFirst({ where: { unitId, modality: input.modalidade } });
  if (!activity) throw AppError.naoEncontrado("Modalidade não encontrada.");

  const teacher = await prisma.staffUser.findFirst({ where: { id: input.professorId, unitId, role: "PROFESSOR", active: true } });
  if (!teacher) throw AppError.naoEncontrado("Professor não encontrado.");

  const startsAt = parseSpDateAndTime(input.data, input.horaInicio);
  const endsAt = parseSpDateAndTime(input.data, input.horaFim);
  if (endsAt <= startsAt) throw AppError.validacao("O horário de término deve ser depois do início.");

  const session = await prisma.classSession.create({
    data: {
      unitId,
      evoConfigurationId: await nextEvoConfigurationId(),
      activityId: activity.id,
      teacherId: teacher.id,
      startsAt,
      endsAt,
      capacity: input.capacidade,
      status: "AGENDADA",
      isSpecialEvent: true,
      theme: input.nome,
    },
  });

  const product = await prisma.product.create({
    data: {
      unitId,
      type: "EVENTO_ESPECIAL",
      name: input.nome,
      description: input.descricao,
      priceCents: Math.round(input.preco * 100),
      credits: null,
      durationDays: 1,
      evoMembershipId: await nextEvoMembershipId(),
    },
  });

  return prisma.specialEvent.create({
    data: { unitId, name: input.nome, description: input.descricao, productId: product.id, sessionId: session.id, createdById },
    include: { product: true, session: { include: { activity: true, teacher: TEACHER_PUBLICO } } },
  });
}

export async function listarEventosEspeciais(unitId: string) {
  return prisma.specialEvent.findMany({
    where: { unitId },
    include: { product: true, session: { include: { activity: true, teacher: TEACHER_PUBLICO } } },
    orderBy: { createdAt: "desc" },
  });
}
