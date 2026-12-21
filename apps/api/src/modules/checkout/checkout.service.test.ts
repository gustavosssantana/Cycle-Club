import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures, createTestProduct, giveMembership, uniqueSuffix } from "../../test/fixtures.js";
import { adicionarAoCarrinho, aplicarCupom, removerDoCarrinho } from "./cart.service.js";
import { finalizarCompra } from "./checkout.service.js";
import { criarEventoEspecial } from "./special-events.service.js";
import { meusPlanos, pedirSuspensao } from "./membership.service.js";
import { criarReserva } from "../agenda/booking.service.js";

describe("carrinho", () => {
  it("adiciona, calcula total e remove item", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 20000 });

    const carrinho = await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 2 });
    expect(carrinho.itens).toHaveLength(1);
    expect(carrinho.subtotalCents).toBe(40000);
    expect(carrinho.totalCents).toBe(40000);

    const vazio = await removerDoCarrinho(member1.id, carrinho.itens[0].cartItemId);
    expect(vazio.itens).toHaveLength(0);
  });

  it("aplica cupom percentual e recalcula o total", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    // Código aleatório, não um literal fixo ("DESC10"): a coluna `code` não
    // é única globalmente e `verifyVoucher`/`aplicarCupom` buscam por
    // código sem filtrar unidade — um literal fixo pode colidir com o
    // mesmo código de uma execução passada deste teste no banco de teste
    // compartilhado (ver nota equivalente em mock-evo-client.test.ts).
    const codigo = `DESC${uniqueSuffix()}`;
    await prisma.coupon.create({
      data: { unitId: unit.id, code: codigo, type: "PERCENTUAL", value: 10, validUntil: new Date(Date.now() + 86_400_000), maxUses: 10 },
    });

    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    const carrinho = await aplicarCupom(member1.id, codigo.toLowerCase());

    expect(carrinho.descontoCents).toBe(1000);
    expect(carrinho.totalCents).toBe(9000);
  });

  it("duas compras concorrentes com o mesmo cupom de uso único não deixam usedCount passar do limite (SEGURANCA.md item A10)", async () => {
    const { unit, member1, member2 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    const codigo = `UNICO${uniqueSuffix()}`;
    const cupom = await prisma.coupon.create({
      data: { unitId: unit.id, code: codigo, type: "PERCENTUAL", value: 10, validUntil: new Date(Date.now() + 86_400_000), maxUses: 1 },
    });

    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await aplicarCupom(member1.id, codigo);
    await adicionarAoCarrinho(member2.id, { produtoId: produto.id, quantidade: 1 });
    await aplicarCupom(member2.id, codigo);

    const resultados = await Promise.allSettled([
      finalizarCompra(member1.id, { metodoPagamento: "CARTAO" }),
      finalizarCompra(member2.id, { metodoPagamento: "CARTAO" }),
    ]);

    const sucesso = resultados.filter((r) => r.status === "fulfilled");
    expect(sucesso.length).toBe(1);

    const atualizado = await prisma.coupon.findUniqueOrThrow({ where: { id: cupom.id } });
    expect(atualizado.usedCount).toBe(1);
  });
});

describe("finalizarCompra", () => {
  it("cartão é aprovado na hora e cria o plano/pacote", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });

    const resultado = await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });
    expect(resultado.status).toBe("PAGO");

    const planos = await meusPlanos(member1.id);
    expect(planos.some((p) => p.produto === produto.name && p.creditosRestantes === 5)).toBe(true);
  });

  it("pix fica pendente e devolve QR code", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });

    const resultado = await finalizarCompra(member1.id, { metodoPagamento: "PIX" });
    expect(resultado.status).toBe("PENDENTE");
    expect(resultado.pix?.copyPaste).toBeTruthy();
  });

  it("compra de ingresso de evento especial cria a reserva automaticamente", async () => {
    const { unit, teacher, member1 } = await createBasicFixtures();
    const admin = await prisma.staffUser.create({
      data: { unitId: unit.id, evoEmployeeId: uniqueSuffix(), name: "Admin Teste", email: `admin.${uniqueSuffix()}@example.com`, passwordHash: "x", role: "ADMIN" },
    });

    const evento = await criarEventoEspecial(unit.id, admin.id, {
      nome: "Bike Especial Fim de Ano",
      modalidade: "BIKE",
      data: "2027-01-15",
      horaInicio: "19:00",
      horaFim: "20:00",
      professorId: teacher.id,
      capacidade: 10,
      preco: 50,
    });

    await adicionarAoCarrinho(member1.id, { produtoId: evento.productId, quantidade: 1 });
    await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });

    const booking = await prisma.booking.findFirst({ where: { sessionId: evento.sessionId, memberId: member1.id } });
    expect(booking?.status).toBe("RESERVADA");
    expect(booking?.source).toBe("EVENTO");
  });

  it("não reserva o evento se o aluno já tem outra aula no mesmo horário (mas a venda continua paga)", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    const admin = await prisma.staffUser.create({
      data: { unitId: unit.id, evoEmployeeId: uniqueSuffix(), name: "Admin Teste", email: `admin.${uniqueSuffix()}@example.com`, passwordHash: "x", role: "ADMIN" },
    });

    const evento = await criarEventoEspecial(unit.id, admin.id, {
      nome: "Bike Especial Fim de Ano",
      modalidade: "BIKE",
      data: "2027-01-15",
      horaInicio: "19:00",
      horaFim: "20:00",
      professorId: teacher.id,
      capacidade: 10,
      preco: 50,
    });
    // Força o evento a cair exatamente no mesmo horário da aula já reservada.
    await prisma.classSession.update({ where: { id: evento.sessionId }, data: { startsAt: session.startsAt, endsAt: session.endsAt } });

    await giveMembership(member1.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    await adicionarAoCarrinho(member1.id, { produtoId: evento.productId, quantidade: 1 });
    const resultado = await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });
    expect(resultado.status).toBe("PAGO");

    const booking = await prisma.booking.findFirst({ where: { sessionId: evento.sessionId, memberId: member1.id } });
    expect(booking).toBeNull();
  });
});

describe("suspensão de plano", () => {
  it("cria o pedido de suspensão", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: null, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });

    const [plano] = await meusPlanos(member1.id);
    await pedirSuspensao(member1.id, {
      memberMembershipId: plano.id,
      dataInicio: "2027-02-01",
      dataFim: "2027-02-10",
      motivo: "Viagem",
    });

    const pedidos = await prisma.suspensionRequest.findMany({ where: { memberMembershipId: plano.id } });
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].status).toBe("PENDENTE");
  });
});

describe("meusPlanos — nome de exibição (AJUSTES-PREVENDA.md item 2)", () => {
  it("mostra o nome de exibição (nunca o código/nome interno 'CC ...') quando o produto tem um", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await prisma.product.create({
      data: {
        unitId: unit.id,
        type: "PLANO_MENSAL",
        name: "CC Studio Anual",
        publicName: "Anual ilimitado",
        priceCents: 39900,
        durationDays: 365,
        evoMembershipId: uniqueSuffix(),
      },
    });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });

    const [plano] = await meusPlanos(member1.id);
    expect(plano.produto).toBe("Anual ilimitado");
  });

  it("cai pro nome interno quando o produto não tem nome de exibição", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });

    const [plano] = await meusPlanos(member1.id);
    expect(plano.produto).toBe(produto.name);
  });
});
