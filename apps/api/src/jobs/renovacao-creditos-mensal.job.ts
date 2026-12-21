import { prisma } from "../lib/prisma.js";
import { addSpDays } from "../lib/datetime.js";
import { runJob } from "./job-runner.js";

/**
 * PLANOS.md item 2: planos "MENSAL_SEM_ACUMULO" (CC ADDON 4/8, CC COMBO
 * 4/8 — contrato anual, mas as aulas/mês não acumulam) renovam os créditos
 * a cada ciclo de 30 dias a partir da compra (ou da última renovação),
 * SUBSTITUINDO o saldo (não somando) — o que sobrou do ciclo anterior se
 * perde, de propósito. Ciclo de 30 dias corridos em vez de "mês calendário"
 * pra não lidar com casos de borda de fim de mês (fevereiro etc.).
 */
export async function jobRenovacaoCreditosMensal(): Promise<void> {
  await runJob("RENOVACAO_CREDITOS_MENSAL", async () => {
    const agora = new Date();
    const candidatas = await prisma.memberMembership.findMany({
      where: { active: true, endDate: { gte: agora }, product: { creditRule: "MENSAL_SEM_ACUMULO" } },
      include: { product: true },
    });

    let renovadas = 0;
    for (const mm of candidatas) {
      const ultimaRenovacao = mm.ultimaRenovacaoMensalEm ?? mm.startDate;
      if (addSpDays(ultimaRenovacao, 30) > agora) continue;
      await prisma.memberMembership.update({
        where: { id: mm.id },
        data: { creditsRemaining: mm.product.credits, ultimaRenovacaoMensalEm: agora },
      });
      renovadas++;
    }

    return `${renovadas} assinatura(s) renovada(s) (créditos mensais sem acúmulo).`;
  });
}
