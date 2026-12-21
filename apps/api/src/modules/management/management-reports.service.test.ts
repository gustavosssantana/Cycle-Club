import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { createBasicFixtures, createTestProduct, giveMembership } from "../../test/fixtures.js";
import { criarReserva } from "../agenda/booking.service.js";
import { marcarPresenca } from "../teacher/attendance.service.js";
import { adicionarAoCarrinho } from "../checkout/cart.service.js";
import { finalizarCompra } from "../checkout/checkout.service.js";
import { getPainel } from "./dashboard.service.js";
import { comparativoModalidades, mapaUsoSala, painelLotacao } from "./reports-occupancy.service.js";
import { listarInadimplentes, listarPagos, relatorioFinanceiro } from "./reports-financial.service.js";
import { alunosSumidos, enviarCupomVolta, quemNaoRenovou } from "./reports-students.service.js";
import { desempenhoProfessores } from "./reports-teachers.service.js";

async function reservarEComprarPresenca(unitId: string, teacherId: string, memberId: string, sessionId: string) {
  await giveMembership(memberId, unitId, { credits: 5 });
  const { bookingId } = await criarReserva(memberId, { sessionId, spotNumber: 1 });
  await marcarPresenca(teacherId, bookingId, "PRESENTE");
  return bookingId;
}

describe("painel inicial", () => {
  it("mostra aula de hoje, alunos ativos e alertas", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await reservarEComprarPresenca(unit.id, teacher.id, member1.id, session.id);
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date(), endsAt: new Date(Date.now() + 3_600_000) } });

    const painel = await getPainel(unit.id);
    expect(painel.aulasHoje).toBeGreaterThanOrEqual(1);
    expect(painel.alunosAtivos).toBeGreaterThanOrEqual(1);
    expect(painel.receitaMesCents).toBeGreaterThanOrEqual(0);
  });
});

describe("relatórios de ocupação", () => {
  it("calcula lotação, uso da sala e comparativo de modalidades", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await reservarEComprarPresenca(unit.id, teacher.id, member1.id, session.id);
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date(), endsAt: new Date(Date.now() + 3_600_000) } });

    const lotacao = await painelLotacao(unit.id, {});
    expect(lotacao.porModalidade.find((m) => m.modalidade === "BIKE")?.aulas).toBeGreaterThanOrEqual(1);

    const uso = await mapaUsoSala(unit.id, {});
    expect(uso.find((u) => u.spotNumber === 1)?.vezesEscolhida).toBeGreaterThanOrEqual(1);

    const comparativo = await comparativoModalidades(unit.id, {});
    expect(comparativo.find((m) => m.modalidade === "BIKE")).toBeTruthy();
  });
});

describe("relatório financeiro", () => {
  it("soma a receita do período e agrupa por método de pagamento", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });

    const relatorio = await relatorioFinanceiro(unit.id, {});
    expect(relatorio.receitaPeriodoCents).toBeGreaterThanOrEqual(10000);
    expect(relatorio.porMetodoPagamento.find((m) => m.metodo === "CARTAO")?.quantidade).toBeGreaterThanOrEqual(1);
  });

  it("listarPagos/listarInadimplentes nunca trazem o passwordHash do aluno junto (SEGURANCA.md item A11)", async () => {
    const { unit, member1 } = await createBasicFixtures();
    await prisma.receivable.create({
      data: { memberId: member1.id, amountCents: 5000, dueDate: new Date(), status: "PAGO", paidAt: new Date() },
    });
    await prisma.receivable.create({
      data: { memberId: member1.id, amountCents: 3000, dueDate: new Date(Date.now() + 86_400_000), status: "PENDENTE" },
    });

    const pagos = await listarPagos(unit.id, {});
    const inadimplentes = await listarInadimplentes(unit.id);
    expect(pagos.length).toBeGreaterThanOrEqual(1);
    expect(inadimplentes.length).toBeGreaterThanOrEqual(1);
    for (const r of [...pagos, ...inadimplentes]) expect(r.member).not.toHaveProperty("passwordHash");
  });
});

describe("alunos sumidos e reativação", () => {
  it("identifica quem está sem aula há mais dias e envia cupom de volta", async () => {
    const { unit, teacher, member1, member2, session } = await createBasicFixtures();
    await reservarEComprarPresenca(unit.id, teacher.id, member1.id, session.id);
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date(Date.now() - 20 * 86_400_000) } });

    const sumidos = await alunosSumidos(unit.id, 15);
    expect(sumidos.some((s) => s.memberId === member1.id)).toBe(true);
    expect(sumidos.some((s) => s.memberId === member2.id)).toBe(true); // nunca teve aula

    const resultado = await enviarCupomVolta(unit.id, member1.id);
    const cupom = await prisma.coupon.findFirst({ where: { code: resultado.cupom } });
    expect(cupom?.memberOnlyId).toBe(member1.id);
  });

  it("quemNaoRenovou reaproveita o EvoClient.getNotRenewed", async () => {
    const { unit } = await createBasicFixtures();
    const resultado = await quemNaoRenovou(unit.id);
    expect(Array.isArray(resultado)).toBe(true);
    expect(resultado).toEqual(await getEvoClient().getNotRenewed());
  });
});

describe("desempenho dos professores", () => {
  it("calcula a ocupação e avaliação de cada professor da unidade", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await reservarEComprarPresenca(unit.id, teacher.id, member1.id, session.id);
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date(), endsAt: new Date(Date.now() + 3_600_000) } });

    const desempenho = await desempenhoProfessores(unit.id, {});
    const doProfessor = desempenho.find((p) => p.professorId === teacher.id);
    expect(doProfessor?.aulas).toBeGreaterThanOrEqual(1);
  });
});
