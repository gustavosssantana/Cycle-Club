import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { addSpDays, spStartOfToday } from "../../lib/datetime.js";

export interface SincronizarFinanceiroResultado {
  criadas: number;
  ignoradas: number;
}

/**
 * OPCAO-B.md, "Financeiro completo no nosso sistema" — vendas feitas no
 * balcão/recepção direto no EVO (não pelo nosso checkout) não aparecem no
 * nosso banco sozinhas. Sincroniza as vendas do dia anterior (cadência
 * diária, 1x de madrugada) marcando a origem como "EVO_BALCAO", pra
 * entrarem no faturamento sem duplicar o que já veio do site.
 *
 * Não sabemos qual produto/pacote foi vendido no balcão (`EvoSale` não
 * traz os itens) — por isso só criamos o registro financeiro (`Sale` +
 * `Receivable`, pro faturamento e "quem pagou"), sem tentar creditar
 * pacote/crédito nenhum (isso só faz sentido pra vendas feitas aqui).
 * Vendas de alunos sem conta local são ignoradas (contadas, não erram).
 */
export async function sincronizarFinanceiroBalcao(): Promise<SincronizarFinanceiroResultado> {
  const evoClient = getEvoClient();
  const vendas = await evoClient.listSales();
  const desde = addSpDays(spStartOfToday(), -1);
  const vendasNaJanela = vendas.filter((v) => !Number.isNaN(new Date(v.createdAt).getTime()) && new Date(v.createdAt) >= desde);

  // MELHORIAS.md Fase 1: pré-carrega em lote em vez de 2 consultas por
  // venda dentro do loop.
  const [existentes, membros] = await Promise.all([
    prisma.sale.findMany({
      where: { OR: [{ id: { in: vendasNaJanela.map((v) => v.idSale) } }, { evoSaleId: { in: vendasNaJanela.map((v) => v.idSale) } }] },
      select: { id: true, evoSaleId: true },
    }),
    prisma.member.findMany({ where: { evoMemberId: { in: vendasNaJanela.map((v) => v.idMember) } } }),
  ]);
  const idsExistentes = new Set([...existentes.map((e) => e.id), ...existentes.map((e) => e.evoSaleId).filter(Boolean)]);
  const membroByEvoId = new Map(membros.map((m) => [m.evoMemberId, m]));

  let criadas = 0;
  let ignoradas = 0;

  for (const venda of vendasNaJanela) {
    const criadaEm = new Date(venda.createdAt);

    // Cobre tanto "já veio do site" (id local = idSale, modo mock ou live
    // já reconciliado) quanto "já sincronizamos esse balcão antes".
    if (idsExistentes.has(venda.idSale)) continue;

    const member = membroByEvoId.get(venda.idMember);
    if (!member) {
      ignoradas++;
      continue;
    }

    const totalCents = Math.round(venda.total * 100);
    const status = venda.status === "PAGO" ? "PAGO" : venda.status === "CANCELADO" ? "CANCELADO" : "PENDENTE";
    const sale = await prisma.sale.create({
      data: {
        memberId: member.id,
        evoSaleId: venda.idSale,
        totalCents,
        paymentMethod: venda.paymentMethod,
        status,
        origin: "EVO_BALCAO",
        paidAt: status === "PAGO" ? criadaEm : null,
      },
    });
    await prisma.receivable.create({
      data: {
        memberId: member.id,
        saleId: sale.id,
        amountCents: totalCents,
        dueDate: criadaEm,
        status: status === "PAGO" ? "PAGO" : "PENDENTE",
        paidAt: status === "PAGO" ? criadaEm : null,
      },
    });
    criadas++;
  }

  return { criadas, ignoradas };
}
