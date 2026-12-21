import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { sairDeTodosOsAparelhos } from "../auth/auth.service.js";
import { logAudit } from "../audit/audit.service.js";

/**
 * Gestão revogando "lembrar aparelho" + sessões ativas de um aluno
 * (EVO-CLIENTE.md item 7: "revogável pela gestão"). Útil pra suporte —
 * ex.: aluno perdeu o celular, ou suspeita de acesso indevido.
 */
export async function revogarAparelhosDoAluno(
  unitId: string,
  staffId: string,
  staffName: string,
  memberId: string,
): Promise<void> {
  // SEGURANCA.md item A3: memberId vem da URL — sem checar a unidade, uma
  // gestão de outra unidade podia revogar aparelhos do aluno de qualquer uma.
  const member = await prisma.member.findUnique({ where: { id: memberId } });
  if (!member || member.unitId !== unitId) throw AppError.naoEncontrado("Aluno não encontrado.");

  await sairDeTodosOsAparelhos({ memberId });

  await logAudit({
    unitId: member.unitId,
    actorType: "STAFF",
    actorId: staffId,
    actorName: staffName,
    action: "ATUALIZAR",
    entity: "Member",
    entityId: member.id,
    description: `Revogou "lembrar aparelho" e sessões ativas de ${member.name}.`,
  });
}
