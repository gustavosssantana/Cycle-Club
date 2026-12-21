import { prisma } from "../../lib/prisma.js";
import { faseAtual, getFasesConfig, precoVigenteCents, produtoDisponivelNaFase, type FasePreco } from "./pricing-phase.service.js";

export interface ProdutoDTO {
  id: string;
  tipo: string;
  codigo: string | null;
  nome: string;
  descricao?: string;
  precoCents: number;
  creditos: number | null;
  duracaoDias: number | null;
  requerContratoOverall: boolean;
  maxUsosPorCpf: number | null;
  /** Add-on (CC ADDON ...) é cobrança adicional sobre o contrato Overall — mostra o preço como "+R$ X/mês". */
  ehAdicional: boolean;
}

/**
 * PLANOS.md item 1: o preco mostrado e o da fase atual (pela data), nunca
 * fixo. Produtos sem venda na fase (ex.: CC STUDIO MENSAL na pre-venda)
 * somem da loja em vez de aparecer com preco errado.
 *
 * AJUSTES-PREVENDA.md item 2: "CC ..." é um código interno (gestão/EVO) —
 * `nome` aqui já é o nome de exibição (`publicName`, com `name` de volta
 * como fallback pra produtos sem nome de exibição próprio); o código em si
 * ainda vai no DTO (`codigo`) só pra uso interno de agrupamento/estilo no
 * front, nunca mostrado como texto na tela.
 */
export async function listarProdutos(unitId: string): Promise<ProdutoDTO[]> {
  const [produtos, config] = await Promise.all([
    prisma.product.findMany({ where: { unitId, active: true }, orderBy: [{ type: "asc" }, { priceCents: "asc" }] }),
    getFasesConfig(unitId),
  ]);
  const fase = faseAtual(config);
  return produtos
    .filter((p) => produtoDisponivelNaFase(p, fase))
    .map((p) => ({
      id: p.id,
      tipo: p.type,
      codigo: p.code,
      nome: p.publicName ?? p.name,
      descricao: p.description ?? undefined,
      precoCents: precoVigenteCents(p, fase),
      creditos: p.credits,
      duracaoDias: p.durationDays,
      requerContratoOverall: p.requiresOverallContract,
      maxUsosPorCpf: p.maxUsosPorCpf,
      ehAdicional: p.code?.startsWith("CC ADDON") ?? false,
    }));
}

export async function faseDePrecoAtual(unitId: string): Promise<FasePreco> {
  return faseAtual(await getFasesConfig(unitId));
}
