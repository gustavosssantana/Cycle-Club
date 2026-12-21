import { AppError } from "@cycle-club/shared";
import type { Member } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { faseAtual, getFasesConfig } from "./pricing-phase.service.js";

/**
 * PLANOS.md item 2: "verificar no EVO uma vez na hora da compra... e
 * guardar o resultado" — nunca checa de novo depois da primeira vez
 * (`overallContratoVerificadoEm` não-nulo já responde sem chamar o EVO).
 */
async function garantirContratoOverallVerificado(member: Member): Promise<boolean> {
  if (member.overallContratoVerificadoEm) return member.overallContratoAtivo ?? false;
  const ativo = await getEvoClient().temContratoOverallAtivo(member.evoMemberId);
  await prisma.member.update({ where: { id: member.id }, data: { overallContratoAtivo: ativo, overallContratoVerificadoEm: new Date() } });
  return ativo;
}

/**
 * PLANOS.md item 2: "Primeira experiência: 1 por CPF (checar CPF em todas
 * as contas, inclusive excluídas)" — não há exclusão definitiva de conta
 * hoje (SEGURANCA.md item A12: pedido de exclusão é manual, por fora do
 * sistema), então "todas as contas" já cobre tudo: nenhum filtro por
 * `active` aqui, de propósito.
 */
async function cpfJaUsouEsteProduto(cpf: string, productCode: string): Promise<boolean> {
  const usado = await prisma.memberMembership.findFirst({
    where: { product: { code: productCode }, member: { cpf } },
  });
  return usado !== null;
}

/**
 * Checagens de ponta-a-ponta que só fazem sentido na hora de fechar a
 * compra de verdade (bem antes de pagar, mas depois de montar o carrinho) —
 * contrato Overall ativo, 1a experiência por CPF e vagas de fundador. Lança
 * `AppError.regraNegocio` com mensagem educada se alguma regra barrar.
 */
export async function validarRegrasDeCompra(
  member: Member,
  itens: Array<{ product: { code: string | null; requiresOverallContract: boolean; maxUsosPorCpf: number | null; creditRule: string | null } }>,
): Promise<void> {
  const precisaContratoOverall = itens.some((i) => i.product.requiresOverallContract);
  if (precisaContratoOverall) {
    const ativo = await garantirContratoOverallVerificado(member);
    if (!ativo) {
      throw AppError.regraNegocio(
        "Esse plano é exclusivo para quem já tem contrato ativo na Overall. Fale com a recepção se você já é aluno(a) Overall e isso parece errado.",
      );
    }
  }

  for (const item of itens) {
    if (item.product.maxUsosPorCpf && item.product.code) {
      if (!member.cpf) {
        throw AppError.regraNegocio("Complete seu CPF no perfil antes de comprar a primeira experiência.");
      }
      if (await cpfJaUsouEsteProduto(member.cpf, item.product.code)) {
        throw AppError.regraNegocio("A primeira experiência já foi usada com esse CPF — ela vale só uma vez.");
      }
    }
  }

  const precisaVagaDeFundador = itens.some((i) => i.product.creditRule === "UM_POR_DIA");
  if (precisaVagaDeFundador) {
    const config = await getFasesConfig(member.unitId);
    if (faseAtual(config) === "PRE_VENDA") {
      const vendidas = await prisma.founderSlot.count({ where: { unitId: member.unitId } });
      if (vendidas >= config.founderLimiteIlimitados) {
        throw AppError.regraNegocio("As vagas de fundador da pré-venda acabaram. Os planos ilimitados voltam a ser vendidos na inauguração.");
      }
    }
  }
}
