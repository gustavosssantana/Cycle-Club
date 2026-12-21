import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { ajustarHorarioSchema, pedirSubstituicaoSchema, temaPlaylistSchema } from "@cycle-club/shared";
import { requireAuth } from "../auth/session.js";
import { listarColegas, minhasTurmas } from "./classes.service.js";
import { listaAoVivo } from "./live-roster.service.js";
import { marcarPresenca } from "./attendance.service.js";
import { acharReservaPorQrCode } from "../student/carteirinha.service.js";
import { meusPedidosDeAjuste, pedirAjusteHorario } from "./schedule-adjustment.service.js";
import { meusPedidosDeSubstituicao, pedirSubstituicao } from "./substitution.service.js";
import { atualizarTemaPlaylist, buscarTemaPlaylist } from "./theme.service.js";
import { meuDesempenho } from "./performance.service.js";

const marcarPresencaSchema = z.object({ status: z.enum(["PRESENTE", "FALTA"]) });
const checkInQrSchema = z.object({ codigo: z.string().min(1) });
const dataQuerySchema = z.object({ data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() });

export async function teacherRoutes(app: FastifyInstance) {
  app.get("/professor/turmas", { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) }, async (request, reply) => {
    const query = dataQuerySchema.parse(request.query);
    reply.send({ turmas: await minhasTurmas(request.auth!.staffId!, query.data) });
  });

  app.get("/professor/colegas", { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) }, async (request, reply) => {
    reply.send({ colegas: await listarColegas(request.auth!.staffId!) });
  });

  app.get(
    "/professor/turmas/:sessionId/alunos",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const staffId = request.auth!.staffId!;
      const [alunos, temaAtual] = await Promise.all([listaAoVivo(staffId, sessionId), buscarTemaPlaylist(staffId, sessionId)]);
      reply.send({ alunos, ...temaAtual });
    },
  );

  app.post(
    "/professor/reservas/:bookingId/presenca",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      const { bookingId } = request.params as { bookingId: string };
      const body = marcarPresencaSchema.parse(request.body);
      reply.send(await marcarPresenca(request.auth!.staffId!, bookingId, body.status));
    },
  );

  /**
   * REDESIGN-4.md item 5(b): check-in por QR — alternativa ao toque manual.
   * Acha a reserva pelo código escaneado e reaproveita `marcarPresenca`
   * (mesma regra de negócio, sincronização com EVO e marcos de aniversário
   * de aulas do toque manual).
   */
  app.post(
    "/professor/turmas/:sessionId/checkin-qr",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const body = checkInQrSchema.parse(request.body);
      const { bookingId, nome } = await acharReservaPorQrCode(sessionId, body.codigo);
      const resultado = await marcarPresenca(request.auth!.staffId!, bookingId, "PRESENTE");
      reply.send({ nome, ...resultado });
    },
  );

  app.post(
    "/professor/ajustes-horario",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      const body = ajustarHorarioSchema.parse(request.body);
      reply.status(201).send(await pedirAjusteHorario(request.auth!.staffId!, body));
    },
  );

  app.get(
    "/professor/ajustes-horario",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      reply.send({ ajustes: await meusPedidosDeAjuste(request.auth!.staffId!) });
    },
  );

  app.post(
    "/professor/substituicoes",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      const body = pedirSubstituicaoSchema.parse(request.body);
      reply.status(201).send(await pedirSubstituicao(request.auth!.staffId!, body));
    },
  );

  app.get(
    "/professor/substituicoes",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      reply.send({ substituicoes: await meusPedidosDeSubstituicao(request.auth!.staffId!) });
    },
  );

  app.put(
    "/professor/turmas/:sessionId/tema",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      const { sessionId } = request.params as { sessionId: string };
      const body = temaPlaylistSchema.parse(request.body);
      reply.send(await atualizarTemaPlaylist(request.auth!.staffId!, sessionId, body));
    },
  );

  app.get(
    "/professor/desempenho",
    { schema: { tags: ["professor"] }, preHandler: requireAuth(["PROFESSOR"]) },
    async (request, reply) => {
      reply.send({ meses: await meuDesempenho(request.auth!.staffId!) });
    },
  );
}
