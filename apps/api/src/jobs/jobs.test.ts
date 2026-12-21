import { describe, expect, it, vi } from "vitest";
import { prisma } from "../lib/prisma.js";
import { createBasicFixtures, createTestMember, createTestProduct, createTestUnit, giveMembership, uniqueSuffix } from "../test/fixtures.js";
import { criarReserva, entrarListaEspera } from "../modules/agenda/booking.service.js";
import { adicionarAoCarrinho } from "../modules/checkout/cart.service.js";
import { finalizarCompra } from "../modules/checkout/checkout.service.js";
import { mockEvoClient } from "../evo/mock-evo-client.js";
import { jobLembreteAula } from "./lembrete-aula.job.js";
import { jobListaEsperaExpiracao } from "./lista-espera-expiracao.job.js";
import { jobCarrinhoAbandonado } from "./carrinho-abandonado.job.js";
import { jobCreditosVencendo } from "./creditos-vencendo.job.js";
import { jobReativacaoSumidos } from "./reativacao-sumidos.job.js";
import { jobSequenciaPosExperimental } from "./sequencia-pos-experimental.job.js";
import { jobAniversario } from "./aniversario.job.js";
import { jobRelatorioMensal } from "./relatorio-mensal.job.js";
import { jobSincronizacao } from "./sincronizacao.job.js";
import { jobConfirmacaoPagamentos } from "./confirmacao-pagamentos.job.js";
import { jobSincronizacaoFinanceiro } from "./sincronizacao-financeiro.job.js";
import { jobRenovacaoCreditosMensal } from "./renovacao-creditos-mensal.job.js";
import { addSpDays } from "../lib/datetime.js";

describe("jobLembreteAula", () => {
  it(
    "envia lembrete para reserva dentro da janela e marca sucesso no Job",
    async () => {
      const { unit, member1, session } = await createBasicFixtures();
      const settings = await prisma.settings.findUniqueOrThrow({ where: { unitId: unit.id } });
      await prisma.classSession.update({
        where: { id: session.id },
        data: { startsAt: new Date(Date.now() + settings.reminderHours * 60 * 60_000 + 5 * 60_000) },
      });
      await giveMembership(member1.id, unit.id, { credits: 3 });
      await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

      await jobLembreteAula();

      const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "LEMBRETE_AULA" } });
      expect(email).toBeTruthy();

      const job = await prisma.job.findFirstOrThrow({ where: { name: "LEMBRETE_AULA" }, orderBy: { startedAt: "desc" } });
      expect(job.status).toBe("SUCESSO");

      // MELHORIAS.md Fase 1: idempotência — rodar de novo na mesma janela não manda o lembrete 2x.
      await jobLembreteAula();
      const emails = await prisma.emailMessage.count({ where: { toEmail: member1.email, template: "LEMBRETE_AULA" } });
      expect(emails).toBe(1);
    },
    // Esse job também percorre TODAS as unidades do banco (igual o
    // RELATORIO_MENSAL, ver nota lá embaixo) e aqui roda 2x — o dobro do
    // tempo padrão pra não flutuar num banco de teste compartilhado grande.
    20_000,
  );
});

describe("jobListaEsperaExpiracao", () => {
  it("expira convocação vencida e promove o próximo da fila", async () => {
    const { unit, member1, member2, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await giveMembership(member2.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });
    await prisma.classSession.update({ where: { id: session.id }, data: { capacity: 1 } });

    await entrarListaEspera(member2.id, session.id);
    await prisma.waitlistEntry.updateMany({
      where: { sessionId: session.id, memberId: member2.id },
      data: { status: "CONVOCADO", respondsBy: new Date(Date.now() - 60_000) },
    });

    await jobListaEsperaExpiracao();

    const entry = await prisma.waitlistEntry.findUniqueOrThrow({ where: { sessionId_memberId: { sessionId: session.id, memberId: member2.id } } });
    expect(entry.status).toBe("EXPIRADO");
  });

  it("roda mesmo se a gestão tentar desligar essa automação (EVO-CLIENTE.md item 7 — nunca desligável)", async () => {
    const { unit, member1, member2, session } = await createBasicFixtures();
    await prisma.settings.update({ where: { unitId: unit.id }, data: { automationsEnabled: JSON.stringify({ LISTA_ESPERA_EXPIRACAO: false }) } });
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await giveMembership(member2.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });
    await prisma.classSession.update({ where: { id: session.id }, data: { capacity: 1 } });

    await entrarListaEspera(member2.id, session.id);
    await prisma.waitlistEntry.updateMany({
      where: { sessionId: session.id, memberId: member2.id },
      data: { status: "CONVOCADO", respondsBy: new Date(Date.now() - 60_000) },
    });

    await jobListaEsperaExpiracao();

    const entry = await prisma.waitlistEntry.findUniqueOrThrow({ where: { sessionId_memberId: { sessionId: session.id, memberId: member2.id } } });
    expect(entry.status).toBe("EXPIRADO");
  });
});

describe("jobCarrinhoAbandonado", () => {
  it("envia lembrete para carrinho parado há mais de 2h e não envia de novo", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await prisma.cart.updateMany({ where: { memberId: member1.id }, data: { updatedAt: new Date(Date.now() - 3 * 60 * 60_000) } });

    await jobCarrinhoAbandonado();
    const emailsAntes = await prisma.emailMessage.count({ where: { toEmail: member1.email, template: "CARRINHO_ABANDONADO" } });
    expect(emailsAntes).toBe(1);

    await jobCarrinhoAbandonado();
    const emailsDepois = await prisma.emailMessage.count({ where: { toEmail: member1.email, template: "CARRINHO_ABANDONADO" } });
    expect(emailsDepois).toBe(1);
  });
});

describe("jobCreditosVencendo", () => {
  it("avisa quando resta 1 crédito", async () => {
    const { unit, member1 } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 1 });

    await jobCreditosVencendo();
    const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "CREDITO_ACABANDO" } });
    expect(email).toBeTruthy();
  });
});

describe("jobReativacaoSumidos", () => {
  it(
    "envia cupom de reativação para quem nunca teve aula",
    async () => {
      const { unit, member1 } = await createBasicFixtures();
      await prisma.settings.update({ where: { unitId: unit.id }, data: { missingStudentDays: 15 } });

      await jobReativacaoSumidos();
      const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "REATIVACAO" } });
      expect(email).toBeTruthy();

      const cupom = await prisma.coupon.findFirst({ where: { memberOnlyId: member1.id, source: "REATIVACAO" } });
      expect(cupom).toBeTruthy();
    },
    // Esse job percorre TODOS os membros de TODAS as unidades do banco —
    // num banco de teste compartilhado que acumula unidades/membros ao
    // longo de uma sessão longa, o tempo cresce; mais folga que o padrão.
    60_000,
  );
});

describe("jobSequenciaPosExperimental", () => {
  it("envia o e-mail D+1 para quem fez experimental e não comprou", async () => {
    const { session } = await createBasicFixtures();
    const booking = await prisma.booking.create({
      data: {
        sessionId: session.id,
        guestName: "Visitante",
        guestEmail: `visitante.${Date.now()}@example.com`,
        source: "EXPERIMENTAL",
        status: "FALTA",
        createdAt: new Date(Date.now() - 1.5 * 24 * 60 * 60_000),
      },
    });

    await jobSequenciaPosExperimental();
    const email = await prisma.emailMessage.findFirst({ where: { toEmail: booking.guestEmail!, template: "POS_EXPERIMENTAL_D1" } });
    expect(email).toBeTruthy();
  });
});

describe("jobAniversario", () => {
  it("envia parabéns para quem faz aniversário hoje", async () => {
    const { member1 } = await createBasicFixtures();
    const hoje = new Date();
    await prisma.member.update({ where: { id: member1.id }, data: { birthDate: new Date(1990, hoje.getMonth(), hoje.getDate()) } });

    await jobAniversario();
    const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "ANIVERSARIO" } });
    expect(email).toBeTruthy();
  });
});

describe("jobRelatorioMensal", () => {
  it(
    "envia o resumo do mês anterior para os admins",
    async () => {
      const { unit } = await createBasicFixtures();
      const admin = await prisma.staffUser.create({
        data: { unitId: unit.id, evoEmployeeId: uniqueSuffix(), name: "Admin Relatório", email: `admin.rel.${uniqueSuffix()}@example.com`, passwordHash: "x", role: "ADMIN" },
      });

      await jobRelatorioMensal();
      const email = await prisma.emailMessage.findFirst({ where: { toEmail: admin.email, template: "RELATORIO_MENSAL" } });
      expect(email).toBeTruthy();

      const antes = await prisma.emailMessage.count({ where: { toEmail: admin.email, template: "RELATORIO_MENSAL" } });
      await jobRelatorioMensal();
      const depois = await prisma.emailMessage.count({ where: { toEmail: admin.email, template: "RELATORIO_MENSAL" } });
      expect(depois).toBe(antes);
    },
    // Esse job percorre TODAS as unidades do banco — num banco de teste
    // compartilhado, acumulam-se muitas unidades ao longo da suíte. Aqui
    // ele roda duas vezes (checar que não duplica o envio), por isso o
    // dobro do tempo.
    60_000,
  );
});

describe("jobSincronizacao", () => {
  it("roda sem erro, registra sucesso e sincroniza a aula existente (OPCAO-B.md item 3)", async () => {
    const { session } = await createBasicFixtures();

    await jobSincronizacao();

    const job = await prisma.job.findFirstOrThrow({ where: { name: "SINCRONIZACAO_EVO" }, orderBy: { startedAt: "desc" } });
    expect(job.status).toBe("SUCESSO");

    // A aula do fixture já existe localmente (criada com o mesmo
    // evoConfigurationId que o MockEvoClient devolve) — a sincronização
    // deve reconhecer e atualizar, não duplicar.
    const sessoesComEsseConfigId = await prisma.classSession.count({ where: { evoConfigurationId: session.evoConfigurationId } });
    expect(sessoesComEsseConfigId).toBe(1);
  });
});

describe("jobConfirmacaoPagamentos (OPCAO-B.md item 5)", () => {
  it("confirma o Pix e credita o pacote quando o EVO já mostra PAGO", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    const { saleId } = await finalizarCompra(member1.id, { metodoPagamento: "PIX" });

    // "Due" agora (em vez de esperar o 1o intervalo de verdade) + o EVO já
    // mostra PAGO (simula o pagamento ter sido feito entre a criação e a consulta).
    // `mockImplementation` (não `mockResolvedValueOnce`) porque o banco de
    // teste é compartilhado — pode haver OUTRAS vendas Pix pendentes "due"
    // de outros testes, cada uma chamando `listSales` pro próprio membro;
    // só respondemos de forma especial pro membro deste teste.
    await prisma.sale.update({ where: { id: saleId }, data: { nextPollAt: new Date(Date.now() - 1000) } });
    const spy = vi.spyOn(mockEvoClient, "listSales").mockImplementation(async (idMember) => {
      if (idMember === member1.evoMemberId) {
        return [{ idSale: saleId, idMember: member1.evoMemberId, total: 100, paymentMethod: "PIX", status: "PAGO", createdAt: new Date().toISOString() }];
      }
      return [];
    });

    await jobConfirmacaoPagamentos();

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("PAGO");
    expect(sale.nextPollAt).toBeNull();

    const membership = await prisma.memberMembership.findFirst({ where: { saleId } });
    expect(membership?.creditsRemaining).toBe(5);
    spy.mockRestore();
  });

  it("ainda PENDENTE no EVO: agenda a próxima tentativa com intervalo maior", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    const { saleId } = await finalizarCompra(member1.id, { metodoPagamento: "PIX" });
    await prisma.sale.update({ where: { id: saleId }, data: { nextPollAt: new Date(Date.now() - 1000) } });

    await jobConfirmacaoPagamentos(); // listSales real do mock -> continua PENDENTE

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("PENDENTE");
    expect(sale.pollAttempts).toBe(1);
    expect(sale.nextPollAt).not.toBeNull();
    expect(sale.nextPollAt!.getTime()).toBeGreaterThan(Date.now());
  });

  it("para de tentar depois de 24h sem confirmação (não cancela, só para o polling)", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    const { saleId } = await finalizarCompra(member1.id, { metodoPagamento: "PIX" });
    await prisma.sale.update({
      where: { id: saleId },
      data: { createdAt: new Date(Date.now() - 25 * 60 * 60_000), nextPollAt: new Date(Date.now() - 1000) },
    });

    await jobConfirmacaoPagamentos();

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: saleId } });
    expect(sale.status).toBe("PENDENTE"); // continua pendente, não assumimos cancelado
    expect(sale.nextPollAt).toBeNull(); // mas para de consultar
  });
});

describe("jobSincronizacaoFinanceiro (OPCAO-B.md, financeiro completo)", () => {
  it("traz uma venda de balcão (feita direto no EVO) que ainda não existe aqui", async () => {
    const { member1 } = await createBasicFixtures();
    const idSaleBalcao = `evo-balcao-${uniqueSuffix()}`;
    vi.spyOn(mockEvoClient, "listSales").mockResolvedValueOnce([
      { idSale: idSaleBalcao, idMember: member1.evoMemberId, total: 150, paymentMethod: "CARTAO", status: "PAGO", createdAt: new Date().toISOString() },
    ]);

    await jobSincronizacaoFinanceiro();

    const job = await prisma.job.findFirstOrThrow({ where: { name: "SINCRONIZACAO_FINANCEIRO" }, orderBy: { startedAt: "desc" } });
    expect(job.status).toBe("SUCESSO");

    const sale = await prisma.sale.findUnique({ where: { evoSaleId: idSaleBalcao } });
    expect(sale?.origin).toBe("EVO_BALCAO");
    expect(sale?.totalCents).toBe(15000);
    expect(sale?.status).toBe("PAGO");
  });

  it("ignora venda de um aluno sem conta local (não erra, só não credita)", async () => {
    vi.spyOn(mockEvoClient, "listSales").mockResolvedValueOnce([
      { idSale: `evo-sem-conta-${uniqueSuffix()}`, idMember: 987_654_321, total: 50, paymentMethod: "PIX", status: "PENDENTE", createdAt: new Date().toISOString() },
    ]);

    await jobSincronizacaoFinanceiro();

    const job = await prisma.job.findFirstOrThrow({ where: { name: "SINCRONIZACAO_FINANCEIRO" }, orderBy: { startedAt: "desc" } });
    expect(job.status).toBe("SUCESSO");
    expect(job.summary).toMatch(/1 ignorada/);
  });
});

describe("jobRenovacaoCreditosMensal (PLANOS.md item 2: 4/8 aulas por mês, sem acúmulo)", () => {
  it("renova pro valor cheio do plano (NÃO soma) quando o ciclo de 30 dias já passou", async () => {
    const unit = await createTestUnit();
    const member = await createTestMember(unit.id);
    const produto = await createTestProduct(unit.id, { credits: 4, creditRule: "MENSAL_SEM_ACUMULO" });
    const mm = await prisma.memberMembership.create({
      data: {
        memberId: member.id,
        productId: produto.id,
        startDate: addSpDays(new Date(), -40),
        endDate: addSpDays(new Date(), 325),
        creditsRemaining: 1, // sobrou 1 do ciclo anterior — não deve somar ao renovar
        active: true,
        ultimaRenovacaoMensalEm: addSpDays(new Date(), -31),
      },
    });

    await jobRenovacaoCreditosMensal();

    const job = await prisma.job.findFirstOrThrow({ where: { name: "RENOVACAO_CREDITOS_MENSAL" }, orderBy: { startedAt: "desc" } });
    expect(job.status).toBe("SUCESSO");
    const atualizado = await prisma.memberMembership.findUniqueOrThrow({ where: { id: mm.id } });
    expect(atualizado.creditsRemaining).toBe(4);
  });

  it("não renova antes de completar os 30 dias do ciclo", async () => {
    const unit = await createTestUnit();
    const member = await createTestMember(unit.id);
    const produto = await createTestProduct(unit.id, { credits: 8, creditRule: "MENSAL_SEM_ACUMULO" });
    const mm = await prisma.memberMembership.create({
      data: {
        memberId: member.id,
        productId: produto.id,
        startDate: addSpDays(new Date(), -10),
        endDate: addSpDays(new Date(), 355),
        creditsRemaining: 3,
        active: true,
        ultimaRenovacaoMensalEm: addSpDays(new Date(), -10),
      },
    });

    await jobRenovacaoCreditosMensal();

    const atualizado = await prisma.memberMembership.findUniqueOrThrow({ where: { id: mm.id } });
    expect(atualizado.creditsRemaining).toBe(3);
  });
});
