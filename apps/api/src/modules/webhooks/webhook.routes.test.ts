import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { createBasicFixtures, giveMembership } from "../../test/fixtures.js";
import { criarReserva } from "../agenda/booking.service.js";

/**
 * SEGURANCA.md item A9: sem o segredo certo, POST /webhooks/evo tem que
 * recusar — senão qualquer um na internet podia forjar "venda paga" numa
 * venda Pix pendente e ganhar crédito sem pagar.
 */
describe("POST /webhooks/evo — segredo obrigatório", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("recusa sem o parâmetro secret", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/webhooks/evo",
      payload: { eventType: "PRESENCA", payload: { idBooking: "x", status: 0 } },
    });
    expect(response.statusCode).toBe(401);
  });

  it("recusa com o secret errado", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/webhooks/evo?secret=segredo-errado",
      payload: { eventType: "PRESENCA", payload: { idBooking: "x", status: 0 } },
    });
    expect(response.statusCode).toBe(401);
  });

  it("aceita com o secret certo (configurado no ambiente de teste)", async () => {
    const { member1, unit, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const response = await app.inject({
      method: "POST",
      url: `/webhooks/evo?secret=${process.env.EVO_WEBHOOK_SECRET}`,
      payload: { eventType: "PRESENCA", payload: { idBooking: bookingId, status: 0 } },
    });
    expect(response.statusCode).toBe(200);
  });
});
