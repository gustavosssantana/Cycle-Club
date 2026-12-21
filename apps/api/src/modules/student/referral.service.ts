import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import { addSpDays, spStartOfToday } from "../../lib/datetime.js";
import { env } from "../../env.js";

export async function meuLinkIndicacao(memberId: string): Promise<{ codigo: string; link: string }> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  return { codigo: member.referralCode, link: `${env.APP_URL}/indicacao/${member.referralCode}` };
}

export async function minhasIndicacoes(memberId: string) {
  return prisma.referral.findMany({ where: { referrerMemberId: memberId }, orderBy: { createdAt: "desc" } });
}

/**
 * Chamado dentro do checkout: se for a primeira compra do aluno e ele
 * informou um código de indicação válido, recompensa quem indicou com um
 * cupom (seção 6.1.17 do CLAUDE.md).
 */
export async function processarIndicacaoNaPrimeiraCompra(memberId: string, codigoIndicacao?: string): Promise<void> {
  if (!codigoIndicacao) return;

  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  if (member.referredByMemberId) return; // já tem indicador registrado

  const paidSalesCount = await prisma.sale.count({ where: { memberId, status: "PAGO" } });
  if (paidSalesCount !== 1) return; // só recompensa na primeira compra

  const referrer = await prisma.member.findUnique({ where: { referralCode: codigoIndicacao.toUpperCase() } });
  if (!referrer || referrer.id === member.id) return;

  const coupon = await prisma.coupon.create({
    data: {
      unitId: referrer.unitId,
      code: `INDIQUE-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "VALOR_FIXO",
      value: 2000,
      validUntil: addSpDays(spStartOfToday(), 90),
      maxUses: 1,
      source: "INDICACAO",
      memberOnlyId: referrer.id,
    },
  });

  await prisma.$transaction([
    prisma.member.update({ where: { id: member.id }, data: { referredByMemberId: referrer.id } }),
    prisma.referral.create({
      data: {
        referrerMemberId: referrer.id,
        referredEmail: member.email,
        referredMemberId: member.id,
        status: "RECOMPENSADO",
        rewardCouponId: coupon.id,
        convertedAt: new Date(),
      },
    }),
  ]);
}
