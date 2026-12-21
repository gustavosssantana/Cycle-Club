import type { PedirSubstituicaoInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { assertTeacherOwnsSession } from "./classes.service.js";

export async function pedirSubstituicao(staffId: string, input: PedirSubstituicaoInput) {
  const session = await assertTeacherOwnsSession(staffId, input.sessionId);

  const substituto = await prisma.staffUser.findFirst({
    where: { id: input.professorSubstitutoId, unitId: session.unitId, role: "PROFESSOR", active: true },
  });
  if (!substituto) throw AppError.naoEncontrado("Professor substituto não encontrado.");
  if (substituto.id === staffId) throw AppError.regraNegocio("Você não pode se substituir.");

  return prisma.substitutionRequest.create({
    data: {
      sessionId: input.sessionId,
      requestedById: staffId,
      substituteTeacherId: substituto.id,
      motivo: input.motivo,
    },
  });
}

export async function meusPedidosDeSubstituicao(staffId: string) {
  return prisma.substitutionRequest.findMany({
    where: { OR: [{ requestedById: staffId }, { substituteTeacherId: staffId }] },
    include: {
      session: { include: { activity: true } },
      // So nome/e-mail — nunca o StaffUser inteiro, que traz passwordHash.
      requestedBy: { select: { id: true, name: true, email: true } },
      substituteTeacher: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}
