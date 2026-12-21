import { prisma } from "../lib/prisma.js";
import { getEvoClient } from "../evo/index.js";
import { confirmarVendaPaga } from "../modules/checkout/sale-confirmation.service.js";
import { runJob } from "./job-runner.js";

/**
 * OPCAO-B.md item 5: sem webhook do EVO ainda (só com o plano PRO), a
 * confirmação de um Pix pendente é por consulta com intervalo crescente —
 * 1, 3, 10 e 30 minutos, depois de 30 em 30 até completar 24h (aí para de
 * tentar: fica pendente até alguém resolver manualmente ou até o webhook
 * existir).
 */
const INTERVALOS_MINUTOS = [1, 3, 10, 30];
const LIMITE_HORAS = 24;

function proximoIntervaloMinutos(tentativaNumero: number): number {
  return INTERVALOS_MINUTOS[tentativaNumero] ?? INTERVALOS_MINUTOS[INTERVALOS_MINUTOS.length - 1];
}

export async function jobConfirmacaoPagamentos(): Promise<void> {
  await runJob("CONFIRMACAO_PAGAMENTOS", async () => {
    const pendentes = await prisma.sale.findMany({
      where: { status: "PENDENTE", paymentMethod: "PIX", nextPollAt: { lte: new Date() } },
      include: { member: true },
    });

    const evoClient = getEvoClient();
    let confirmadas = 0;
    let paradas = 0;

    for (const sale of pendentes) {
      const horasDesdeACriacao = (Date.now() - sale.createdAt.getTime()) / (60 * 60_000);
      if (horasDesdeACriacao > LIMITE_HORAS) {
        // Para de tentar (fica PENDENTE, sem mais polling automático) —
        // não cancela sozinho: isso é uma decisão de negócio da gestão.
        await prisma.sale.update({ where: { id: sale.id }, data: { nextPollAt: null } });
        paradas++;
        continue;
      }

      const vendasDoAluno = await evoClient.listSales(sale.member.evoMemberId);
      const idEvo = sale.evoSaleId ?? sale.id;
      const noEvo = vendasDoAluno.find((v) => v.idSale === idEvo);

      if (noEvo?.status === "PAGO") {
        await confirmarVendaPaga(sale.id);
        confirmadas++;
      } else {
        const proximaTentativa = sale.pollAttempts + 1;
        await prisma.sale.update({
          where: { id: sale.id },
          data: {
            pollAttempts: proximaTentativa,
            nextPollAt: new Date(Date.now() + proximoIntervaloMinutos(proximaTentativa) * 60_000),
          },
        });
      }
    }

    return `${confirmadas} venda(s) confirmada(s), ${paradas} parada(s) (24h+ sem confirmação).`;
  });
}
