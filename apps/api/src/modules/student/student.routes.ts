import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { avaliarAulaSchema, solicitarExclusaoSchema } from "@cycle-club/shared";
import { requireAuth } from "../auth/session.js";
import { listarHistorico } from "./historico.service.js";
import { estatisticasPessoais } from "./stats.service.js";
import { conquistas } from "./achievements.service.js";
import { atualizarPreferenciaRanking, minhaPreferenciaRanking, rankingDoMes } from "./ranking.service.js";
import { meusPontos, resgatarPontos } from "./points.service.js";
import { meuLinkIndicacao, minhasIndicacoes } from "./referral.service.js";
import { avaliarAula } from "./reviews.service.js";
import { gerarIcsDaReserva } from "./ics.service.js";
import { avaliacaoFisica, meusTreinos } from "./fitness.service.js";
import { meusDados, solicitarExclusao } from "./privacy.service.js";
import { meuMes } from "./meu-mes.service.js";
import { carteirinha } from "./carteirinha.service.js";

const preferenciaRankingSchema = z.object({ aparecer: z.boolean() });

export async function studentRoutes(app: FastifyInstance) {
  app.get("/aluno/historico", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const { pagina } = z.object({ pagina: z.coerce.number().int().positive().default(1) }).parse(request.query);
    const { itens, cancellationHours, temMais } = await listarHistorico(request.auth!.memberId!, pagina);
    reply.send({ historico: itens, cancellationHours, pagina, temMais });
  });

  app.get("/aluno/estatisticas", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await estatisticasPessoais(request.auth!.memberId!));
  });

  app.get("/aluno/conquistas", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await conquistas(request.auth!.memberId!));
  });

  /** REDESIGN-4.md item 5(a): "Meu mês no Cycle" — retrospectiva estilo Stories. */
  app.get("/aluno/meu-mes", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await meuMes(request.auth!.memberId!));
  });

  /** REDESIGN-4.md item 5(b): carteirinha digital com QR de check-in. */
  app.get("/aluno/carteirinha", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await carteirinha(request.auth!.memberId!));
  });

  app.get("/aluno/ranking", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const [ranking, apareco] = await Promise.all([
      rankingDoMes(request.auth!.unitId),
      minhaPreferenciaRanking(request.auth!.memberId!),
    ]);
    reply.send({ ranking, apareco });
  });

  app.put("/aluno/ranking/preferencia", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    const body = preferenciaRankingSchema.parse(request.body);
    await atualizarPreferenciaRanking(request.auth!.memberId!, body.aparecer);
    reply.send({ ok: true });
  });

  app.get("/aluno/pontos", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await meusPontos(request.auth!.memberId!));
  });

  app.post("/aluno/pontos/resgatar", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.status(201).send(await resgatarPontos(request.auth!.memberId!));
  });

  app.get("/aluno/indicacao", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await meuLinkIndicacao(request.auth!.memberId!));
  });

  app.get("/aluno/indicacao/historico", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ indicacoes: await minhasIndicacoes(request.auth!.memberId!) });
  });

  app.post(
    "/aluno/reservas/:bookingId/avaliar",
    { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { bookingId } = request.params as { bookingId: string };
      const body = avaliarAulaSchema.parse(request.body);
      reply.status(201).send(await avaliarAula(request.auth!.memberId!, bookingId, body));
    },
  );

  app.get(
    "/aluno/reservas/:bookingId/ics",
    { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const { bookingId } = request.params as { bookingId: string };
      const ics = await gerarIcsDaReserva(request.auth!.memberId!, bookingId);
      reply.header("Content-Type", "text/calendar; charset=utf-8");
      reply.header("Content-Disposition", 'attachment; filename="aula-cycle-club.ics"');
      reply.send(ics);
    },
  );

  app.get("/aluno/avaliacao-fisica", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ avaliacoes: await avaliacaoFisica(request.auth!.memberId!) });
  });

  app.get("/aluno/treinos", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send({ treinos: await meusTreinos(request.auth!.memberId!) });
  });

  // --- Meus dados (SEGURANCA.md item A12 — LGPD) -----------------------------
  app.get("/aluno/meus-dados", { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) }, async (request, reply) => {
    reply.send(await meusDados(request.auth!.memberId!));
  });

  app.post(
    "/aluno/solicitar-exclusao",
    { schema: { tags: ["aluno"] }, preHandler: requireAuth(["ALUNO"]) },
    async (request, reply) => {
      const body = solicitarExclusaoSchema.parse(request.body);
      reply.status(201).send(await solicitarExclusao(request.auth!.memberId!, body.motivo));
    },
  );
}
