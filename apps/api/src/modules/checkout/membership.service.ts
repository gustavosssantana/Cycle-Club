import type { PedirSuspensaoInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { toSpDateString } from "../../lib/datetime.js";

export interface MeuPlanoDTO {
  id: string;
  produto: string;
  tipo: string;
  inicio: string;
  fim: string;
  creditosRestantes: number | null;
  /** REDESIGN.md: barra de progresso "X de Y aulas" — fixo da compra, nunca muda. */
  creditosTotais: number | null;
  ativo: boolean;
}

export async function meusPlanos(memberId: string): Promise<MeuPlanoDTO[]> {
  const memberships = await prisma.memberMembership.findMany({
    where: { memberId },
    include: { product: true },
    orderBy: { endDate: "desc" },
  });
  return memberships.map((mm) => ({
    id: mm.id,
    // AJUSTES-PREVENDA.md item 2: "CC ..." é só pra gestão/EVO — "Meus
    // planos" é tela do aluno, igual à Loja.
    produto: mm.product.publicName ?? mm.product.name,
    tipo: mm.product.type,
    inicio: toSpDateString(mm.startDate),
    fim: toSpDateString(mm.endDate),
    creditosRestantes: mm.creditsRemaining,
    creditosTotais: mm.creditsTotal,
    ativo: mm.active && mm.endDate >= new Date(),
  }));
}

export interface HistoricoCreditoDTO {
  data: string;
  quantidade: number;
  descricao: string;
}

/**
 * REDESIGN-2.md item 6: "histórico de créditos" (-1 aula / +10 aulas) na
 * tela de créditos — referência 08. Duas fontes claras e honestas, sem
 * tentar reconstruir toda a lógica de estorno de cancelamento:
 * - "+N": cada pacote de créditos comprado (`creditsTotal`), na data da
 *   compra;
 * - "-1": cada reserva que CONSUMIU um crédito e CONTINUA consumindo
 *   (reservada, presente ou falta) — reservas canceladas ficam de fora
 *   porque não dá pra saber por aqui, sem outro campo no banco, se o
 *   crédito foi devolvido ou não; melhor omitir esse caso raro do que
 *   arriscar mostrar um "-1" errado num histórico.
 */
export async function historicoCreditos(memberId: string): Promise<HistoricoCreditoDTO[]> {
  const [compras, usos] = await Promise.all([
    prisma.memberMembership.findMany({
      where: { memberId, creditsTotal: { not: null } },
      include: { product: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.booking.findMany({
      where: { memberId, usedMemberMembershipId: { not: null }, status: { in: ["RESERVADA", "PRESENTE", "FALTA", "FALTA_JUSTIFICADA"] } },
      include: { session: { include: { activity: true } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  const eventos: HistoricoCreditoDTO[] = [
    ...compras.map((c) => ({
      data: c.createdAt.toISOString(),
      quantidade: c.creditsTotal ?? 0,
      descricao: `Compra ${c.product.publicName ?? c.product.name}`,
    })),
    ...usos.map((b) => ({
      data: b.createdAt.toISOString(),
      quantidade: -1,
      descricao: b.session.activity.name,
    })),
  ];

  return eventos.sort((a, b) => b.data.localeCompare(a.data)).slice(0, 40);
}

export async function pedirSuspensao(memberId: string, input: PedirSuspensaoInput): Promise<void> {
  const membership = await prisma.memberMembership.findUnique({ where: { id: input.memberMembershipId } });
  if (!membership || membership.memberId !== memberId) throw AppError.naoEncontrado("Plano não encontrado.");

  await getEvoClient().requestSuspension({
    idMemberMembership: membership.id,
    startDate: input.dataInicio,
    endDate: input.dataFim,
    reason: input.motivo,
  });
}

export async function listarSuspensoes(memberId: string) {
  return prisma.suspensionRequest.findMany({
    where: { memberMembership: { memberId } },
    include: { memberMembership: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
  });
}
