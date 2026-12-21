import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";

// So nome/e-mail do aluno — nunca o Member inteiro, que traz passwordHash/cpf.
const MEMBER_PUBLICO = { select: { id: true, name: true, email: true } } as const;

/**
 * SEGURANCA.md item A12 (LGPD): pedidos de exclusão de conta pendentes,
 * pra gestão decidir (igual ajuste de horário/substituição).
 */
export async function listarPedidosExclusao(unitId: string) {
  return prisma.dataDeletionRequest.findMany({
    where: { unitId, status: "PENDENTE" },
    include: { member: MEMBER_PUBLICO },
    orderBy: { createdAt: "asc" },
  });
}

export async function decidirExclusao(
  unitId: string,
  decisorId: string,
  requestId: string,
  input: { aprovado: boolean; comentario?: string },
) {
  const pedido = await prisma.dataDeletionRequest.findUnique({ where: { id: requestId } });
  // SEGURANCA.md item A3: checa a unidade do pedido, não só o id — gestão
  // de uma unidade não decide pedido de outra unidade.
  if (!pedido || pedido.unitId !== unitId) throw AppError.naoEncontrado("Pedido de exclusão não encontrado.");
  if (pedido.status !== "PENDENTE") throw AppError.conflito("Esse pedido já foi decidido.");

  // Nunca apaga automaticamente: há obrigação legal de guardar registro
  // financeiro por um tempo. "Concluído" aqui só marca que a gestão tratou
  // o pedido (por fora do sistema, manualmente) — fica documentado na
  // auditoria de quem decidiu e quando.
  return prisma.dataDeletionRequest.update({
    where: { id: requestId },
    data: {
      status: input.aprovado ? "CONCLUIDO" : "REJEITADO",
      decidedById: decisorId,
      decidedAt: new Date(),
      comentario: input.comentario,
    },
  });
}
