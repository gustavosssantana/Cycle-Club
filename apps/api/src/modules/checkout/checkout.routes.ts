import type { FastifyInstance } from "fastify";
import { adicionarAoCarrinhoSchema, aplicarCupomSchema, finalizarCompraSchema, pedirSuspensaoSchema } from "@cycle-club/shared";
import { requireAuth } from "../auth/session.js";
import { listarProdutos } from "./catalog.service.js";
import { adicionarAoCarrinho, aplicarCupom, removerCupom, removerDoCarrinho, verCarrinho } from "./cart.service.js";
import { finalizarCompra } from "./checkout.service.js";
import { historicoCreditos, listarSuspensoes, meusPlanos, pedirSuspensao } from "./membership.service.js";

export async function checkoutRoutes(app: FastifyInstance) {
  app.get("/aluno/produtos", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ produtos: await listarProdutos(request.auth!.unitId) });
  });

  app.get("/aluno/carrinho", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await verCarrinho(request.auth!.memberId!));
  });

  app.post("/aluno/carrinho/itens", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const body = adicionarAoCarrinhoSchema.parse(request.body);
    reply.status(201).send(await adicionarAoCarrinho(request.auth!.memberId!, body));
  });

  app.delete(
    "/aluno/carrinho/itens/:cartItemId",
    { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { cartItemId } = request.params as { cartItemId: string };
      reply.send(await removerDoCarrinho(request.auth!.memberId!, cartItemId));
    },
  );

  // SEGURANCA.md item A7: sem limite por IP, dava pra tentar muitos códigos
  // de cupom rapidamente (força bruta num código curto).
  app.post(
    "/aluno/carrinho/cupom",
    { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]), config: { rateLimit: { max: 20, timeWindow: "5 minutes" } } },
    async (request, reply) => {
      const body = aplicarCupomSchema.parse(request.body);
      reply.send(await aplicarCupom(request.auth!.memberId!, body.codigo));
    },
  );

  app.delete("/aluno/carrinho/cupom", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await removerCupom(request.auth!.memberId!));
  });

  // SEGURANCA.md item A7: limite por IP na finalização de compra —
  // defesa extra contra clique duplo/replay automatizado, além das travas
  // atômicas do item A10.
  app.post(
    "/aluno/checkout",
    { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]), config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const body = finalizarCompraSchema.parse(request.body);
      reply.status(201).send(await finalizarCompra(request.auth!.memberId!, body));
    },
  );

  app.get("/aluno/planos", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ planos: await meusPlanos(request.auth!.memberId!) });
  });

  app.get("/aluno/planos/suspensoes", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ suspensoes: await listarSuspensoes(request.auth!.memberId!) });
  });

  app.get("/aluno/planos/historico-creditos", { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ historico: await historicoCreditos(request.auth!.memberId!) });
  });

  app.post(
    "/aluno/planos/:memberMembershipId/suspensao",
    { schema: { tags: ["checkout"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { memberMembershipId } = request.params as { memberMembershipId: string };
      const body = pedirSuspensaoSchema.parse({ ...(request.body as object), memberMembershipId });
      await pedirSuspensao(request.auth!.memberId!, body);
      reply.status(201).send({ ok: true });
    },
  );
}
