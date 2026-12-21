import type { PeriodoQuery } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { addSpDays, formatSp, spStartOfToday } from "../../lib/datetime.js";
import { resolvePeriodo } from "./period.js";

export interface RelatorioFinanceiroDTO {
  receitaPeriodoCents: number;
  receitaPorMes: Array<{ mes: string; receitaCents: number }>;
  porMetodoPagamento: Array<{ metodo: string; totalCents: number; quantidade: number }>;
  porTipoProduto: Array<{ tipo: string; totalCents: number; quantidade: number }>;
}

export async function relatorioFinanceiro(unitId: string, periodo: PeriodoQuery): Promise<RelatorioFinanceiroDTO> {
  const { de, ate } = resolvePeriodo(periodo);

  const vendasPeriodo = await prisma.sale.findMany({
    where: { member: { unitId }, status: "PAGO", paidAt: { gte: de, lt: ate } },
    include: { items: { include: { product: true } } },
  });

  const receitaPeriodoCents = vendasPeriodo.reduce((s, v) => s + v.totalCents, 0);

  const porMetodo = new Map<string, { totalCents: number; quantidade: number }>();
  const porTipo = new Map<string, { totalCents: number; quantidade: number }>();
  for (const venda of vendasPeriodo) {
    const m = porMetodo.get(venda.paymentMethod) ?? { totalCents: 0, quantidade: 0 };
    m.totalCents += venda.totalCents;
    m.quantidade += 1;
    porMetodo.set(venda.paymentMethod, m);

    for (const item of venda.items) {
      const t = porTipo.get(item.product.type) ?? { totalCents: 0, quantidade: 0 };
      t.totalCents += item.unitPriceCents * item.quantity;
      t.quantidade += item.quantity;
      porTipo.set(item.product.type, t);
    }
  }

  const receitaPorMes: Array<{ mes: string; receitaCents: number }> = [];
  const hoje = spStartOfToday();
  for (let i = 5; i >= 0; i--) {
    const referencia = addSpDays(hoje, -30 * i);
    const mesStr = formatSp(referencia, "yyyy-MM");
    const inicioMes = new Date(Date.UTC(referencia.getUTCFullYear(), referencia.getUTCMonth(), 1));
    const fimMes = new Date(Date.UTC(referencia.getUTCFullYear(), referencia.getUTCMonth() + 1, 1));
    const soma = await prisma.sale.aggregate({
      where: { member: { unitId }, status: "PAGO", paidAt: { gte: inicioMes, lt: fimMes } },
      _sum: { totalCents: true },
    });
    receitaPorMes.push({ mes: mesStr, receitaCents: soma._sum.totalCents ?? 0 });
  }

  return {
    receitaPeriodoCents,
    receitaPorMes,
    porMetodoPagamento: [...porMetodo.entries()].map(([metodo, v]) => ({ metodo, ...v })),
    porTipoProduto: [...porTipo.entries()].map(([tipo, v]) => ({ tipo, ...v })),
  };
}

// SEGURANCA.md item A11: segredo nunca em resposta — `include: { member:
// true }` trazia a linha do Member inteira (passwordHash incluído) pra
// dentro de `/gestao/relatorios/pagamentos`, visível pra ADMIN/FINANCEIRO.
const MEMBER_SEM_SENHA = { select: { id: true, name: true, email: true } } as const;

export async function listarPagos(unitId: string, periodo: PeriodoQuery) {
  const { de, ate } = resolvePeriodo(periodo);
  return prisma.receivable.findMany({
    where: { member: { unitId }, status: "PAGO", paidAt: { gte: de, lt: ate } },
    include: { member: MEMBER_SEM_SENHA },
    orderBy: { paidAt: "desc" },
  });
}

// MELHORIAS.md Fase 1: diferente de `listarPagos`, esse relatório não tem
// filtro de período — sem um limite, a tela (e o Excel) cresceriam sem
// parar conforme o estúdio acumula inadimplência. 500 é bem acima do que
// um estúdio de verdade teria em aberto ao mesmo tempo; os mais antigos
// (os que mais precisam de atenção) vêm primeiro.
const LIMITE_INADIMPLENTES = 500;

export async function listarInadimplentes(unitId: string) {
  return prisma.receivable.findMany({
    where: { member: { unitId }, status: { in: ["PENDENTE", "ATRASADO"] } },
    include: { member: MEMBER_SEM_SENHA },
    orderBy: { dueDate: "asc" },
    take: LIMITE_INADIMPLENTES,
  });
}

export interface LinhaPagamentoExcelDTO {
  [key: string]: string;
  nome: string;
  email: string;
  valor: string;
  vencimento: string;
  status: string;
}

/**
 * MELHORIAS.md Fase 1: a formatação pra Excel (pagos + inadimplentes
 * combinados, cents→reais, data ISO) morava na rota de `/exportar` — move
 * pro serviço, que é quem já sabe o formato dos dois relatórios.
 */
export async function linhasPagamentosParaExcel(unitId: string, periodo: PeriodoQuery): Promise<LinhaPagamentoExcelDTO[]> {
  const [pagos, inadimplentes] = await Promise.all([listarPagos(unitId, periodo), listarInadimplentes(unitId)]);
  return [...pagos, ...inadimplentes].map((r) => ({
    nome: r.member.name,
    email: r.member.email,
    valor: (r.amountCents / 100).toFixed(2),
    vencimento: r.dueDate.toISOString().slice(0, 10),
    status: r.status,
  }));
}

export interface PrevisaoReceitaDTO {
  mes: string;
  receitaPrevistaCents: number;
}

export async function previsaoReceita(unitId: string): Promise<PrevisaoReceitaDTO[]> {
  const hoje = spStartOfToday();
  const planosAtivos = await prisma.memberMembership.findMany({
    where: { active: true, endDate: { gte: hoje }, product: { unitId, type: "PLANO_MENSAL" } },
    include: { product: true },
  });
  const receitaMensalCents = planosAtivos.reduce((s, p) => s + p.product.priceCents, 0);

  return [1, 2, 3].map((i) => ({
    mes: formatSp(addSpDays(hoje, 30 * i), "yyyy-MM"),
    receitaPrevistaCents: receitaMensalCents,
  }));
}
