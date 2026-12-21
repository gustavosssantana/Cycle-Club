import { randomUUID } from "node:crypto";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { addSpDays, spStartOfToday } from "../../lib/datetime.js";

/** Regra simples de conversão: 100 pontos (fitcoins) = R$ 10 de cupom. */
const PONTOS_POR_CUPOM = 100;
const VALOR_CUPOM_CENTS = 1000;

export async function meusPontos(memberId: string): Promise<{ saldo: number; proximoCupomEm: number }> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  const fitcoins = await getEvoClient().getFitcoins(member.evoMemberId);
  return { saldo: fitcoins.balance, proximoCupomEm: Math.max(0, PONTOS_POR_CUPOM - fitcoins.balance) };
}

export async function resgatarPontos(memberId: string): Promise<{ cupom: string; valorCents: number }> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  const fitcoins = await getEvoClient().getFitcoins(member.evoMemberId);
  if (fitcoins.balance < PONTOS_POR_CUPOM) {
    throw AppError.regraNegocio(`Você precisa de pelo menos ${PONTOS_POR_CUPOM} pontos para resgatar um cupom.`);
  }

  await getEvoClient().addFitcoins(member.evoMemberId, -PONTOS_POR_CUPOM);

  const coupon = await prisma.coupon.create({
    data: {
      unitId: member.unitId,
      code: `PONTOS-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "VALOR_FIXO",
      value: VALOR_CUPOM_CENTS,
      validUntil: addSpDays(spStartOfToday(), 60),
      maxUses: 1,
      source: "PONTOS",
      memberOnlyId: memberId,
    },
  });

  return { cupom: coupon.code, valorCents: VALOR_CUPOM_CENTS };
}
