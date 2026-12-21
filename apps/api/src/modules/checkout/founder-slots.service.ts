import { prisma } from "../../lib/prisma.js";
import { faseAtual, getFasesConfig } from "./pricing-phase.service.js";

/**
 * PLANOS.md item 3: registra 1 vaga de fundador ocupada (contador público
 * da página de pré-venda) quando um plano ilimitado é pago durante a
 * pré-venda. Chamado tanto por `sale-confirmation.service.ts` (venda PIX
 * confirmada depois) quanto por `MockEvoClient.createSale` (cartão paga na
 * hora — o mock já cria a assinatura ali mesmo, sem passar por
 * `confirmarVendaPaga`). Fica neste arquivo (sem importar nada de `evo/`)
 * de propósito, pra `mock-evo-client.ts` poder chamar sem criar um import
 * circular com `evo/index.js`.
 */
export async function registrarVagaDeFundadorSeAplicavel(
  unitId: string,
  memberId: string,
  saleId: string,
  item: { product: { creditRule: string | null } },
): Promise<void> {
  if (item.product.creditRule !== "UM_POR_DIA") return;
  const config = await getFasesConfig(unitId);
  if (faseAtual(config) !== "PRE_VENDA") return;
  await prisma.founderSlot.create({ data: { unitId, memberId, saleId, origem: "SITE" } });
}
