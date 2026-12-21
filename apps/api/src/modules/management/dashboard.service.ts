import { prisma } from "../../lib/prisma.js";
import { formatSp, spDateTime, spStartOfToday } from "../../lib/datetime.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";
import { percentualComUmaDecimal } from "../../lib/occupancy.js";

export interface AulaHojeDTO {
  nome: string;
  horaInicio: string;
  reservas: number;
  capacidade: number;
}

export interface TransacaoRecenteDTO {
  aluno: string;
  produto: string;
  valorCents: number;
  status: "PAGO" | "PENDENTE";
}

export interface PainelDTO {
  receitaMesCents: number;
  aulasHoje: number;
  lotacaoMediaPercent: number;
  alunosAtivos: number;
  novosAlunosMes: number;
  alertas: {
    aulasVazias: number;
    inadimplentes: number;
    alunosSumidos: number;
  };
  // REDESIGN-2.md item 5: painel mais rico, no nivel da referencia 09.
  reservasMes: number;
  recebidoHojeCents: number;
  ocupacaoHojeReservas: number;
  ocupacaoHojeCapacidade: number;
  aulasDeHoje: AulaHojeDTO[];
  financeiro: {
    recebidoMesCents: number;
    aReceberCents: number;
    inadimplenciaPercent: number;
    /** REDESIGN-3.md item 6: "equilibre a altura" do cartão Financeiro com
     * uma meta do mês — próximo múltiplo de R$5.000 acima do recebido, pra
     * sempre mostrar uma barra em progresso (nunca cheia, nunca vazia). */
    metaMesCents: number;
  };
  receita7Dias: Array<{ dia: string; valorCents: number }>;
  transacoesRecentes: TransacaoRecenteDTO[];
}

export async function getPainel(unitId: string): Promise<PainelDTO> {
  const hoje = spStartOfToday();
  const inicioMes = spDateTime(Number(formatSp(hoje, "yyyy")), Number(formatSp(hoje, "MM")), 1);
  const amanha = new Date(hoje.getTime() + 24 * 60 * 60_000);
  const cutoffSumidos = new Date(hoje.getTime() - 15 * 24 * 60 * 60_000);

  const [
    receitaMes,
    aulasHojeSessions,
    alunosAtivos,
    novosAlunosMes,
    inadimplentes,
    membrosAtivos,
    presencasRecentes,
    reservasMes,
    recebidoHoje,
    aReceber,
    receivablesDoMes,
    vendasRecentes,
  ] = await Promise.all([
    prisma.sale.aggregate({
      where: { member: { unitId }, status: "PAGO", paidAt: { gte: inicioMes } },
      _sum: { totalCents: true },
    }),
    prisma.classSession.findMany({
      where: { unitId, startsAt: { gte: hoje, lt: amanha }, isSpecialEvent: false },
      include: { activity: true, _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } } },
      orderBy: { startsAt: "asc" },
    }),
    prisma.member.count({ where: { unitId, active: true, memberships: { some: { active: true, endDate: { gte: hoje } } } } }),
    prisma.member.count({ where: { unitId, createdAt: { gte: inicioMes } } }),
    prisma.receivable.count({ where: { member: { unitId }, status: { in: ["PENDENTE", "ATRASADO"] } } }),
    prisma.member.findMany({ where: { unitId, active: true }, select: { id: true } }),
    prisma.booking.findMany({
      where: { status: "PRESENTE", member: { unitId }, session: { startsAt: { gte: cutoffSumidos } } },
      select: { memberId: true },
      distinct: ["memberId"],
    }),
    prisma.booking.count({ where: { member: { unitId }, status: { in: ACTIVE_BOOKING_STATUSES }, createdAt: { gte: inicioMes } } }),
    prisma.sale.aggregate({ where: { member: { unitId }, status: "PAGO", paidAt: { gte: hoje, lt: amanha } }, _sum: { totalCents: true } }),
    prisma.receivable.aggregate({ where: { member: { unitId }, status: { in: ["PENDENTE", "ATRASADO"] } }, _sum: { amountCents: true } }),
    prisma.receivable.groupBy({
      by: ["status"],
      where: { member: { unitId }, dueDate: { gte: inicioMes, lt: amanha } },
      _count: { _all: true },
    }),
    prisma.sale.findMany({
      where: { member: { unitId }, status: { in: ["PAGO", "PENDENTE"] } },
      orderBy: { createdAt: "desc" },
      take: 5,
      // `cart` cobre vendas feitas pelo checkout do site; `memberships`
      // (criadas na confirmação da venda) cobre as de balcão no EVO, que
      // não passam por carrinho — sem isso, essas apareciam só como
      // "Compra" genérico nas transações recentes.
      include: { member: true, cart: { include: { items: { include: { product: true } } } }, memberships: { include: { product: true } } },
    }),
  ]);

  const idsComAulaRecente = new Set(presencasRecentes.map((p) => p.memberId));
  const alunosSumidos = membrosAtivos.filter((m) => !idsComAulaRecente.has(m.id)).length;

  const aulasVazias = aulasHojeSessions.filter((s) => s._count.bookings === 0).length;
  const lotacoes = aulasHojeSessions.filter((s) => s.capacity > 0).map((s) => s._count.bookings / s.capacity);
  const lotacaoMediaPercent = percentualComUmaDecimal(lotacoes.reduce((a, b) => a + b, 0), lotacoes.length);

  const ocupacaoHojeReservas = aulasHojeSessions.reduce((s, ses) => s + ses._count.bookings, 0);
  const ocupacaoHojeCapacidade = aulasHojeSessions.reduce((s, ses) => s + ses.capacity, 0);

  const totalReceivablesDoMes = receivablesDoMes.reduce((s, r) => s + r._count._all, 0);
  const atrasadosDoMes = receivablesDoMes.find((r) => r.status === "ATRASADO")?._count._all ?? 0;
  const inadimplenciaPercent = totalReceivablesDoMes > 0 ? Math.round((atrasadosDoMes / totalReceivablesDoMes) * 1000) / 10 : 0;

  const receita7Dias = await receitaUltimosDias(unitId, hoje, 7);

  const transacoesRecentes: TransacaoRecenteDTO[] = vendasRecentes.map((v) => {
    const nomesProduto = v.cart?.items.length
      ? v.cart.items.map((i) => i.product.publicName ?? i.product.name)
      : v.memberships.map((m) => m.product.publicName ?? m.product.name);
    return {
      aluno: v.member.name,
      produto: nomesProduto.join(", ") || "Compra",
      valorCents: v.totalCents,
      status: v.status === "PAGO" ? "PAGO" : "PENDENTE",
    };
  });

  return {
    receitaMesCents: receitaMes._sum.totalCents ?? 0,
    aulasHoje: aulasHojeSessions.length,
    lotacaoMediaPercent,
    alunosAtivos,
    novosAlunosMes,
    alertas: { aulasVazias, inadimplentes, alunosSumidos },
    reservasMes,
    recebidoHojeCents: recebidoHoje._sum.totalCents ?? 0,
    ocupacaoHojeReservas,
    ocupacaoHojeCapacidade,
    aulasDeHoje: aulasHojeSessions.map((s) => ({
      nome: s.activity.name,
      horaInicio: formatSp(s.startsAt, "HH:mm"),
      reservas: s._count.bookings,
      capacidade: s.capacity,
    })),
    financeiro: {
      recebidoMesCents: receitaMes._sum.totalCents ?? 0,
      aReceberCents: aReceber._sum.amountCents ?? 0,
      inadimplenciaPercent,
      metaMesCents: (Math.floor((receitaMes._sum.totalCents ?? 0) / 500_000) + 1) * 500_000,
    },
    receita7Dias,
    transacoesRecentes,
  };
}

async function receitaUltimosDias(unitId: string, hoje: Date, dias: number): Promise<Array<{ dia: string; valorCents: number }>> {
  const janelas = Array.from({ length: dias }, (_, i) => {
    const inicio = new Date(hoje.getTime() - (dias - 1 - i) * 24 * 60 * 60_000);
    const fim = new Date(inicio.getTime() + 24 * 60 * 60_000);
    return { inicio, fim };
  });

  const somas = await Promise.all(
    janelas.map(({ inicio, fim }) =>
      prisma.sale.aggregate({ where: { member: { unitId }, status: "PAGO", paidAt: { gte: inicio, lt: fim } }, _sum: { totalCents: true } }),
    ),
  );

  return janelas.map(({ inicio }, i) => ({
    dia: formatSp(inicio, "dd/MM"),
    valorCents: somas[i]._sum.totalCents ?? 0,
  }));
}
