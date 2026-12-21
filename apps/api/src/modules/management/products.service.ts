import type { AtualizarProdutoInput, CriarProdutoInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";

/**
 * Pacotes de crédito e planos mensais, editáveis pela gestão
 * (EVO-CLIENTE.md item 2: "nada fixo no código" — preço, quantidade de
 * créditos e validade vêm daqui, não de constantes no código; PLANOS.md
 * item 1: as 3 fases de preço e o código "CC ..." também). Eventos
 * especiais (`EVENTO_ESPECIAL`) têm tela e fluxo próprios
 * (`special-events.service.ts`) — de propósito fora desta lista, pra não
 * misturar os dois tipos de produto numa tela só.
 */
export async function listarProdutosGestao(unitId: string) {
  return prisma.product.findMany({
    where: { unitId, type: { in: ["PACOTE_CREDITO", "PLANO_MENSAL"] } },
    orderBy: [{ type: "asc" }, { priceCents: "asc" }],
  });
}

function centsOrNull(reais: number | null | undefined): number | null | undefined {
  if (reais === undefined) return undefined;
  if (reais === null) return null;
  return Math.round(reais * 100);
}

export async function criarProduto(unitId: string, input: CriarProdutoInput) {
  if (input.codigo) {
    const existente = await prisma.product.findFirst({ where: { unitId, code: input.codigo } });
    if (existente) throw AppError.conflito(`Já existe um plano com o código "${input.codigo}".`);
  }

  return prisma.product.create({
    data: {
      unitId,
      type: input.tipo,
      name: input.nome,
      description: input.descricao,
      priceCents: Math.round(input.precoReais * 100),
      // Plano mensal é ilimitado — EXCETO "MENSAL_SEM_ACUMULO" (CC ADDON/COMBO
      // 4 e 8), que é um plano mensal com um número fixo de aulas por mês.
      credits: input.tipo === "PLANO_MENSAL" && input.creditRule !== "MENSAL_SEM_ACUMULO" ? null : (input.creditos ?? null),
      durationDays: input.duracaoDias,
      code: input.codigo ?? undefined,
      publicName: input.nomeExibicao ?? undefined,
      priceCentsPreVenda: centsOrNull(input.precoReaisPreVenda) ?? undefined,
      priceCentsInauguracao: centsOrNull(input.precoReaisInauguracao) ?? undefined,
      disponivelPreVenda: input.disponivelPreVenda,
      evoContratoIdPreVenda: input.evoContratoIdPreVenda ?? undefined,
      evoContratoIdInauguracao: input.evoContratoIdInauguracao ?? undefined,
      evoContratoIdRegular: input.evoContratoIdRegular ?? undefined,
      creditRule: input.creditRule ?? undefined,
      requiresOverallContract: input.requiresOverallContract,
      maxUsosPorCpf: input.maxUsosPorCpf ?? undefined,
    },
  });
}

export async function atualizarProduto(unitId: string, productId: string, input: AtualizarProdutoInput) {
  const produto = await prisma.product.findUnique({ where: { id: productId } });
  if (!produto || produto.unitId !== unitId) throw AppError.naoEncontrado("Pacote ou plano não encontrado.");

  if (input.codigo) {
    const existente = await prisma.product.findFirst({ where: { unitId, code: input.codigo, id: { not: productId } } });
    if (existente) throw AppError.conflito(`Já existe um plano com o código "${input.codigo}".`);
  }

  const creditRuleEfetiva = input.creditRule !== undefined ? input.creditRule : produto.creditRule;
  const ilimitado = produto.type === "PLANO_MENSAL" && creditRuleEfetiva !== "MENSAL_SEM_ACUMULO";

  return prisma.product.update({
    where: { id: productId },
    data: {
      name: input.nome,
      description: input.descricao,
      priceCents: input.precoReais !== undefined ? Math.round(input.precoReais * 100) : undefined,
      credits: ilimitado ? null : input.creditos,
      durationDays: input.duracaoDias,
      active: input.ativo,
      code: input.codigo,
      publicName: input.nomeExibicao,
      priceCentsPreVenda: centsOrNull(input.precoReaisPreVenda),
      priceCentsInauguracao: centsOrNull(input.precoReaisInauguracao),
      disponivelPreVenda: input.disponivelPreVenda,
      evoContratoIdPreVenda: input.evoContratoIdPreVenda,
      evoContratoIdInauguracao: input.evoContratoIdInauguracao,
      evoContratoIdRegular: input.evoContratoIdRegular,
      creditRule: input.creditRule,
      requiresOverallContract: input.requiresOverallContract,
      maxUsosPorCpf: input.maxUsosPorCpf,
    },
  });
}
