import { prisma } from "../../lib/prisma.js";

/**
 * Pequenos helpers para gerar os "ids do EVO" (inteiros estáveis) de
 * registros criados por nós (eventos especiais). Baixa concorrência
 * (ações de gestão) — um `MAX + 1` é suficiente, sem precisar de uma
 * sequência própria no banco.
 */
export async function nextEvoConfigurationId(): Promise<number> {
  const max = await prisma.classSession.aggregate({ _max: { evoConfigurationId: true } });
  return (max._max.evoConfigurationId ?? 10_000) + 1;
}

export async function nextEvoMembershipId(): Promise<number> {
  const max = await prisma.product.aggregate({ _max: { evoMembershipId: true } });
  return (max._max.evoMembershipId ?? 100) + 1;
}
