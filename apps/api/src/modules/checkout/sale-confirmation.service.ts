import { prisma } from "../../lib/prisma.js";
import { registrarVagaDeFundadorSeAplicavel } from "./founder-slots.service.js";

/**
 * Credita uma venda confirmada como paga (OPCAO-B.md item 5) — chamado
 * tanto pelo webhook do EVO (`webhooks/webhook.service.ts`, quando houver
 * plano PRO) quanto pela consulta com intervalo crescente
 * (`jobs/confirmacao-pagamentos.job.ts`), pra nunca duplicar a lógica de
 * "o que acontece quando um Pix pendente é pago": marca a venda/recebível
 * como pagos e cria os pacotes/créditos. Idempotente — chamar de novo numa
 * venda já paga não faz nada (`false` de volta).
 */
export async function confirmarVendaPaga(saleId: string): Promise<boolean> {
  const sale = await prisma.sale.findUnique({ where: { id: saleId } });
  if (!sale || sale.status !== "PENDENTE") return false;

  const paidAt = new Date();
  await prisma.sale.update({ where: { id: saleId }, data: { status: "PAGO", paidAt, nextPollAt: null } });
  await prisma.receivable.updateMany({ where: { saleId }, data: { status: "PAGO", paidAt } });

  const items = await prisma.saleItem.findMany({ where: { saleId }, include: { product: true } });
  for (const item of items) {
    const endDate = new Date(paidAt.getTime() + (item.product.durationDays ?? 30) * 24 * 60 * 60 * 1000);
    await prisma.memberMembership.create({
      data: {
        memberId: sale.memberId,
        productId: item.productId,
        startDate: paidAt,
        endDate,
        creditsRemaining: item.product.credits !== null ? item.product.credits * item.quantity : null,
        // REDESIGN.md: barra de progresso "X de Y aulas" - valor fixo da
        // compra, nunca muda (diferente de `creditsRemaining`).
        creditsTotal: item.product.credits !== null ? item.product.credits * item.quantity : null,
        saleId,
        // PLANOS.md item 2: planos "MENSAL_SEM_ACUMULO" (CC ADDON/COMBO 4 e
        // 8) começam o ciclo de renovação na compra.
        ultimaRenovacaoMensalEm: item.product.creditRule === "MENSAL_SEM_ACUMULO" ? paidAt : undefined,
      },
    });
    await registrarVagaDeFundadorSeAplicavel(item.product.unitId, sale.memberId, saleId, item);
  }

  return true;
}
