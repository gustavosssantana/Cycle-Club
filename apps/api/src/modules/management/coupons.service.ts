import type { AtualizarCupomInput, CriarCupomInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { parseSpDateAndTime } from "../../lib/datetime.js";

export async function listarCupons(unitId: string) {
  return prisma.coupon.findMany({ where: { unitId }, orderBy: { createdAt: "desc" } });
}

export async function criarCupom(unitId: string, createdById: string, input: CriarCupomInput) {
  const existente = await prisma.coupon.findUnique({ where: { unitId_code: { unitId, code: input.codigo } } });
  if (existente) throw AppError.conflito("Já existe um cupom com esse código.");

  return prisma.coupon.create({
    data: {
      unitId,
      createdById,
      code: input.codigo,
      type: input.tipo,
      value: input.tipo === "VALOR_FIXO" ? Math.round(input.valor * 100) : Math.round(input.valor),
      validUntil: parseSpDateAndTime(input.validoAte, "23:59"),
      maxUses: input.limiteUso,
    },
  });
}

export async function atualizarCupom(unitId: string, couponId: string, input: AtualizarCupomInput) {
  const cupom = await prisma.coupon.findUnique({ where: { id: couponId } });
  if (!cupom || cupom.unitId !== unitId) throw AppError.naoEncontrado("Cupom não encontrado.");

  return prisma.coupon.update({
    where: { id: couponId },
    data: {
      active: input.ativo,
      validUntil: input.validoAte ? parseSpDateAndTime(input.validoAte, "23:59") : undefined,
      maxUses: input.limiteUso,
    },
  });
}
