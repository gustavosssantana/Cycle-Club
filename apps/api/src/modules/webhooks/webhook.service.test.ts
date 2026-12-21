import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures, createTestProduct, giveMembership } from "../../test/fixtures.js";
import { criarReserva } from "../agenda/booking.service.js";
import { adicionarAoCarrinho } from "../checkout/cart.service.js";
import { finalizarCompra } from "../checkout/checkout.service.js";
import { processarWebhook } from "./webhook.service.js";

describe("processarWebhook", () => {
  it("VENDA confirma um Pix pendente e cria o plano/pacote", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    const resultado = await finalizarCompra(member1.id, { metodoPagamento: "PIX" });
    expect(resultado.status).toBe("PENDENTE");

    await processarWebhook("VENDA", { idSale: resultado.saleId });

    const sale = await prisma.sale.findUniqueOrThrow({ where: { id: resultado.saleId } });
    expect(sale.status).toBe("PAGO");

    const membership = await prisma.memberMembership.findFirst({ where: { saleId: resultado.saleId } });
    expect(membership?.creditsRemaining).toBe(5);
  });

  it("PRESENCA marca a presença da reserva", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    await processarWebhook("PRESENCA", { idBooking: bookingId, status: 0 });

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("PRESENTE");
  });

  it("registra o evento mesmo quando não há ação a tomar (ex.: CADASTRO de alguém que não existe)", async () => {
    await processarWebhook("CADASTRO", { idMember: 999_999_999 });
    const evento = await prisma.webhookEvent.findFirst({ where: { eventType: "CADASTRO" }, orderBy: { createdAt: "desc" } });
    expect(evento?.processedAt).toBeTruthy();
  });
});
