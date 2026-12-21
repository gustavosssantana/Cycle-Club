import type { AtualizarFasesPrecoInput, RegistrarVendaBalcaoFundadorInput } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { parseSpDateAndTime, toSpDateString } from "../../lib/datetime.js";
import { getFasesConfig } from "../checkout/pricing-phase.service.js";

/** PLANOS.md item 1/3: datas das fases e limite de fundadores, visiveis e editaveis pela gestao. */
export async function getFasesPrecoGestao(unitId: string) {
  const config = await getFasesConfig(unitId);
  const vendidas = await prisma.founderSlot.count({ where: { unitId } });
  return {
    inauguracaoEm: toSpDateString(config.inauguracaoEm),
    precoRegularDesdeEm: toSpDateString(config.precoRegularDesdeEm),
    founderLimiteIlimitados: config.founderLimiteIlimitados,
    founderVendidos: vendidas,
  };
}

export async function atualizarFasesPreco(unitId: string, input: AtualizarFasesPrecoInput) {
  await prisma.settings.update({
    where: { unitId },
    data: {
      inauguracaoEm: parseSpDateAndTime(input.inauguracaoEm, "00:00"),
      precoRegularDesdeEm: parseSpDateAndTime(input.precoRegularDesdeEm, "00:00"),
      founderLimiteIlimitados: input.founderLimiteIlimitados,
    },
  });
  return getFasesPrecoGestao(unitId);
}

/**
 * PLANOS.md item 3: "contar vendas do site e as do balcão que vêm na
 * sincronização noturna" — na prática, a sincronização noturna de balcão
 * (`financeiro-sync.service.ts`) não sabe qual produto foi vendido (o EVO
 * não devolve os itens da venda, só o total — ver comentário lá), então não
 * dá pra atribuir automaticamente uma venda de balcão a um plano ilimitado
 * fundador. Registrado em DECISIONS.md: a gestão lança manualmente aqui
 * quando conferir, à noite, que uma venda de balcão foi de um plano
 * ilimitado durante a pré-venda.
 */
export async function registrarVendaBalcaoFundador(unitId: string, staffId: string, input: RegistrarVendaBalcaoFundadorInput) {
  await prisma.founderSlot.create({ data: { unitId, origem: "BALCAO_MANUAL", nota: input.nota, createdById: staffId } });
  return getFasesPrecoGestao(unitId);
}

export async function listarVagasDeFundador(unitId: string) {
  return prisma.founderSlot.findMany({
    where: { unitId },
    include: { member: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
}
