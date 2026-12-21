import type { FastifyInstance } from "fastify";
import {
  cancelarReservaSchema,
  criarReservaSchema,
  entrarListaEsperaSchema,
  listarAgendaQuerySchema,
  repetirReservaSchema,
  trazerAmigoSchema,
} from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { requireAuth } from "../auth/session.js";
import { getMapaSala, listarAgendaDoAluno, obterSessaoDaAgenda } from "./agenda.service.js";
import {
  cancelarReserva,
  confirmarVagaListaEspera,
  criarReserva,
  entrarListaEspera,
  repetirReserva,
  trazerAmigo,
} from "./booking.service.js";

export async function agendaRoutes(app: FastifyInstance) {
  app.get("/aluno/agenda", { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const query = listarAgendaQuerySchema.parse(request.query);
    reply.send(await listarAgendaDoAluno(request.auth!.unitId, query.data, query.modalidade));
  });

  app.get(
    "/aluno/agenda/:sessionId",
    { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const sessao = await obterSessaoDaAgenda(request.auth!.unitId, sessionId);
      if (!sessao) throw AppError.naoEncontrado("Essa aula não existe ou não pertence a esta unidade.");
      reply.send(sessao);
    },
  );

  app.get(
    "/aluno/agenda/:sessionId/mapa-sala",
    { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const mapa = await getMapaSala(sessionId, request.auth!.memberId!);
      reply.send(mapa);
    },
  );

  app.post("/aluno/reservas", { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const body = criarReservaSchema.parse(request.body);
    const result = await criarReserva(request.auth!.memberId!, body);
    reply.status(201).send(result);
  });

  app.post(
    "/aluno/reservas/:bookingId/cancelar",
    { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { bookingId } = request.params as { bookingId: string };
      const body = cancelarReservaSchema.parse(request.body ?? {});
      const result = await cancelarReserva(request.auth!.memberId!, bookingId, body.motivo);
      reply.send(result);
    },
  );

  app.post(
    "/aluno/agenda/:sessionId/lista-espera",
    { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      entrarListaEsperaSchema.parse({ sessionId });
      const result = await entrarListaEspera(request.auth!.memberId!, sessionId);
      reply.status(201).send(result);
    },
  );

  app.post(
    "/aluno/lista-espera/:waitlistEntryId/confirmar",
    { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { waitlistEntryId } = request.params as { waitlistEntryId: string };
      const result = await confirmarVagaListaEspera(request.auth!.memberId!, waitlistEntryId);
      reply.status(201).send(result);
    },
  );

  app.post("/aluno/reservas/repetir", { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const body = repetirReservaSchema.parse(request.body);
    const resultados = await repetirReserva(request.auth!.memberId!, body);
    reply.status(201).send({ resultados });
  });

  app.post(
    "/aluno/agenda/:sessionId/trazer-amigo",
    { schema: { tags: ["agenda"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const body = trazerAmigoSchema.parse({ ...(request.body as object), sessionId });
      const result = await trazerAmigo(request.auth!.memberId!, body);
      reply.status(201).send(result);
    },
  );
}
