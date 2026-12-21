import type { FastifyInstance } from "fastify";
import { aulaExperimentalPublicaSchema } from "@cycle-club/shared";
import { z } from "zod";
import { agendarAulaExperimental, listarAgendaExperimental } from "./experimental.service.js";
import { getPreVendaPublicaPadrao } from "../checkout/pre-venda-publica.service.js";

const agendaQuerySchema = z.object({ data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

/** Rotas públicas (sem login) — aula experimental, seção 6.1.22 do CLAUDE.md. */
export async function experimentalRoutes(app: FastifyInstance) {
  app.get("/experimental/agenda", { schema: { tags: ["aluno"] } }, async (request, reply) => {
    const query = agendaQuerySchema.parse(request.query);
    reply.send({ itens: await listarAgendaExperimental(query.data) });
  });

  // PLANOS.md item 3: dados da seção de pré-venda na home (pública, sem login).
  app.get("/pre-venda", { schema: { tags: ["aluno"] } }, async (_request, reply) => {
    reply.send(await getPreVendaPublicaPadrao());
  });

  // SEGURANCA.md item A7: rota pública (sem login) que cria prospect no EVO
  // e manda e-mail — sem limite por IP, dava pra criar reservas/prospects
  // fantasma ou estourar a cota de e-mail só repetindo a chamada.
  app.post(
    "/experimental/agendar",
    { schema: { tags: ["aluno"] }, config: { rateLimit: { max: 5, timeWindow: "15 minutes" } } },
    async (request, reply) => {
      const body = aulaExperimentalPublicaSchema.parse(request.body);
      reply.status(201).send(await agendarAulaExperimental(body));
    },
  );
}
