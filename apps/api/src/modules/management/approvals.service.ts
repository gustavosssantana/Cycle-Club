import type { AprovarAjusteHorarioInput, AprovarSubstituicaoInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { parseSpDateAndTime, toSpDateString, toSpTimeString } from "../../lib/datetime.js";

// So os campos que a tela realmente usa (nome/e-mail) — nunca o StaffUser
// inteiro, que traz passwordHash.
const STAFF_PUBLICO = { select: { id: true, name: true, email: true } } as const;

export async function listarAjustesPendentes(unitId: string) {
  return prisma.scheduleAdjustment.findMany({
    where: { status: "PENDENTE", session: { unitId } },
    include: { session: { include: { activity: true } }, requestedBy: STAFF_PUBLICO },
    orderBy: { createdAt: "asc" },
  });
}

export async function listarSubstituicoesPendentes(unitId: string) {
  return prisma.substitutionRequest.findMany({
    where: { status: "PENDENTE", session: { unitId } },
    include: { session: { include: { activity: true } }, requestedBy: STAFF_PUBLICO, substituteTeacher: STAFF_PUBLICO },
    orderBy: { createdAt: "asc" },
  });
}

export async function decidirAjusteHorario(unitId: string, decisorId: string, adjustmentId: string, input: AprovarAjusteHorarioInput) {
  const ajuste = await prisma.scheduleAdjustment.findUnique({ where: { id: adjustmentId }, include: { session: true } });
  // SEGURANCA.md item A3: sem checar a unidade da aula, a gestão de uma
  // unidade podia aprovar/rejeitar um pedido de ajuste de outra unidade.
  if (!ajuste || ajuste.session.unitId !== unitId) throw AppError.naoEncontrado("Pedido de ajuste não encontrado.");
  if (ajuste.status !== "PENDENTE") throw AppError.conflito("Esse pedido já foi decidido.");

  if (input.aprovado) {
    const data = ajuste.novaData ? toSpDateString(ajuste.novaData) : toSpDateString(ajuste.session.startsAt);
    const hora = ajuste.novoHorarioInicio ?? toSpTimeString(ajuste.session.startsAt);
    const duracaoMs = ajuste.session.endsAt.getTime() - ajuste.session.startsAt.getTime();
    const novoInicio = parseSpDateAndTime(data, hora);

    await prisma.classSession.update({
      where: { id: ajuste.sessionId },
      data: { startsAt: novoInicio, endsAt: new Date(novoInicio.getTime() + duracaoMs) },
    });
  }

  return prisma.scheduleAdjustment.update({
    where: { id: adjustmentId },
    data: { status: input.aprovado ? "APROVADO" : "REJEITADO", decidedById: decisorId, decidedAt: new Date(), comentario: input.comentario },
  });
}

export async function decidirSubstituicao(unitId: string, decisorId: string, requestId: string, input: AprovarSubstituicaoInput) {
  const pedido = await prisma.substitutionRequest.findUnique({ where: { id: requestId }, include: { session: true } });
  // SEGURANCA.md item A3: mesma checagem — sem isso, a gestão de uma
  // unidade podia decidir um pedido de substituição de outra unidade.
  if (!pedido || pedido.session.unitId !== unitId) throw AppError.naoEncontrado("Pedido de substituição não encontrado.");
  if (pedido.status !== "PENDENTE") throw AppError.conflito("Esse pedido já foi decidido.");

  if (input.aprovado) {
    await prisma.classSession.update({ where: { id: pedido.sessionId }, data: { substituteTeacherId: pedido.substituteTeacherId } });
  }

  return prisma.substitutionRequest.update({
    where: { id: requestId },
    data: { status: input.aprovado ? "APROVADO" : "REJEITADO", decidedById: decisorId, decidedAt: new Date(), comentario: input.comentario },
  });
}
