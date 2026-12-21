import type { FastifyInstance } from "fastify";
import { criarEventoEspecialSchema } from "@cycle-club/shared";
import { requireAuth } from "../auth/session.js";
import { logAudit } from "../audit/audit.service.js";
import { criarEventoEspecial, listarEventosEspeciais } from "./special-events.service.js";

export async function specialEventsRoutes(app: FastifyInstance) {
  app.get("/gestao/eventos-especiais", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN", "FINANCEIRO"]) }, async (request, reply) => {
    reply.send({ eventos: await listarEventosEspeciais(request.auth!.unitId) });
  });

  app.post("/gestao/eventos-especiais", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = criarEventoEspecialSchema.parse(request.body);
    const evento = await criarEventoEspecial(request.auth!.unitId, request.auth!.staffId!, body);

    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "CRIAR",
      entity: "SpecialEvent",
      entityId: evento.id,
      description: `Criou o evento especial "${body.nome}".`,
    });

    reply.status(201).send(evento);
  });
}
