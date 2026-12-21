import { describe, expect, it } from "vitest";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures, createTestProduct, giveMembership } from "../../test/fixtures.js";
import { criarReserva } from "../agenda/booking.service.js";
import { adicionarAoCarrinho } from "../checkout/cart.service.js";
import { finalizarCompra } from "../checkout/checkout.service.js";
import { meusDados, solicitarExclusao } from "./privacy.service.js";

/** SEGURANCA.md item A12 (LGPD): aluno baixa os próprios dados e pede exclusão. */
describe("meusDados", () => {
  it("traz perfil, reservas e compras do aluno, sem o passwordHash", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });

    const dados = await meusDados(member1.id);

    expect(dados.perfil).not.toHaveProperty("passwordHash");
    expect(dados.perfil.email).toBe(member1.email);
    expect(dados.reservas.length).toBeGreaterThanOrEqual(1);
    expect(dados.compras.length).toBeGreaterThanOrEqual(1);

    const evento = await prisma.auditLog.findFirst({ where: { actorId: member1.id, action: "EXPORTAR", entity: "Member" } });
    expect(evento).toBeTruthy();
  });
});

describe("solicitarExclusao", () => {
  it("cria o pedido e recusa um segundo pedido enquanto o primeiro está pendente", async () => {
    const { member1 } = await createBasicFixtures();

    const pedido = await solicitarExclusao(member1.id, "Não uso mais o estúdio.");
    const registro = await prisma.dataDeletionRequest.findUniqueOrThrow({ where: { id: pedido.id } });
    expect(registro.status).toBe("PENDENTE");

    await expect(solicitarExclusao(member1.id)).rejects.toThrow(AppError);
  });
});
