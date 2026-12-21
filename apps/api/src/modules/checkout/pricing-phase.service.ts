import { prisma } from "../../lib/prisma.js";
import { spDateTime } from "../../lib/datetime.js";

/**
 * PLANOS.md item 1: tabela oficial da Flavia (enviada 17/12/2026) com 3
 * fases de preco. So existe 1 data de corte entre pre-venda e inauguracao
 * (nao 2 datas independentes "fim da pre-venda" / "inicio da inauguracao")
 * de proposito - são o mesmo instante, e ter 2 campos editáveis separados
 * so abriria espaço pra gestão configurar uma contradição (uma antes da
 * outra). Ver DECISIONS.md.
 */
export type FasePreco = "PRE_VENDA" | "INAUGURACAO" | "REGULAR";

// Datas padrao do contrato com a Flavia (17/12/2026): pre-venda ate
// 05/03/2027, inauguracao 06/03/2027, preco regular desde 01/04/2027.
// Usadas quando a gestao ainda nao editrou nada em `Settings`.
export const INAUGURACAO_PADRAO = spDateTime(2027, 3, 6, 0, 0);
export const REGULAR_DESDE_PADRAO = spDateTime(2027, 4, 1, 0, 0);

export interface FasesConfig {
  inauguracaoEm: Date;
  precoRegularDesdeEm: Date;
  founderLimiteIlimitados: number;
}

export async function getFasesConfig(unitId: string): Promise<FasesConfig> {
  const settings = await prisma.settings.findUniqueOrThrow({ where: { unitId } });
  return {
    inauguracaoEm: settings.inauguracaoEm ?? INAUGURACAO_PADRAO,
    precoRegularDesdeEm: settings.precoRegularDesdeEm ?? REGULAR_DESDE_PADRAO,
    founderLimiteIlimitados: settings.founderLimiteIlimitados,
  };
}

export function faseAtual(config: Pick<FasesConfig, "inauguracaoEm" | "precoRegularDesdeEm">, agora: Date = new Date()): FasePreco {
  if (agora < config.inauguracaoEm) return "PRE_VENDA";
  if (agora < config.precoRegularDesdeEm) return "INAUGURACAO";
  return "REGULAR";
}

/** Preco vigente de um produto na fase informada (REGULAR = `priceCents`, sempre o fallback). */
export function precoVigenteCents(
  product: { priceCents: number; priceCentsPreVenda: number | null; priceCentsInauguracao: number | null },
  fase: FasePreco,
): number {
  if (fase === "PRE_VENDA" && product.priceCentsPreVenda != null) return product.priceCentsPreVenda;
  if (fase === "INAUGURACAO" && product.priceCentsInauguracao != null) return product.priceCentsInauguracao;
  return product.priceCents;
}

/** Alguns planos (ex.: CC STUDIO MENSAL) nao sao vendidos na pre-venda. */
export function produtoDisponivelNaFase(product: { disponivelPreVenda: boolean }, fase: FasePreco): boolean {
  return fase !== "PRE_VENDA" || product.disponivelPreVenda;
}
