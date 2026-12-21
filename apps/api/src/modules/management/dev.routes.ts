import type { FastifyInstance } from "fastify";
import { AppError, simularWebhookSchema } from "@cycle-club/shared";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { env } from "../../env.js";
import { requireAuth } from "../auth/session.js";
import { processarWebhook } from "../webhooks/webhook.service.js";
import { chamadasEvoHoje, chamadasEvoNoMes } from "../../evo/http-evo-client.js";

const jobsQuerySchema = z.object({ limite: z.coerce.number().int().positive().max(500).default(100) });
const emailsQuerySchema = z.object({ limite: z.coerce.number().int().positive().max(500).default(100), toEmail: z.string().optional() });

function assertDevMode(): void {
  if (env.NODE_ENV !== "development") {
    throw AppError.naoEncontrado("Rota não encontrada.");
  }
}

/**
 * Ferramentas de desenvolvimento (secao 6.3.20 do CLAUDE.md): caixa de
 * e-mails, simulador de webhooks do EVO e status dos jobs. So respondem
 * com `NODE_ENV=development` — em produção, 404 (nem revela que existem).
 */
export async function devRoutes(app: FastifyInstance) {
  app.get("/gestao/dev/emails", { schema: { tags: ["dev"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    assertDevMode();
    const query = emailsQuerySchema.parse(request.query);
    const emails = await prisma.emailMessage.findMany({
      where: query.toEmail ? { toEmail: query.toEmail } : {},
      orderBy: { sentAt: "desc" },
      take: query.limite,
    });
    reply.send({ emails });
  });

  app.get("/gestao/dev/jobs", { schema: { tags: ["dev"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    assertDevMode();
    const query = jobsQuerySchema.parse(request.query);
    const jobs = await prisma.job.findMany({ orderBy: { startedAt: "desc" }, take: query.limite });
    reply.send({ jobs });
  });

  app.get("/gestao/dev/webhooks", { schema: { tags: ["dev"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    assertDevMode();
    const eventos = await prisma.webhookEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
    reply.send({ eventos });
  });

  app.post("/gestao/dev/webhooks/simular", { schema: { tags: ["dev"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    assertDevMode();
    const body = simularWebhookSchema.parse(request.body);
    await processarWebhook(body.eventType, body.payload, true);
    reply.status(201).send({ ok: true });
  });

  /**
   * Contador diário E mensal de chamadas reais ao EVO (OPCAO-B.md item 8
   * — a trava continua só diária; o mensal é só visibilidade, já que o
   * plano gratuito também tem um limite de 1.000/mês).
   */
  app.get("/gestao/dev/evo-chamadas", { schema: { tags: ["dev"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    assertDevMode();
    const [usadasHoje, usadasNoMes] = await Promise.all([chamadasEvoHoje(), chamadasEvoNoMes()]);
    reply.send({
      usadas: usadasHoje,
      limite: env.EVO_DAILY_LIMIT,
      usadasNoMes,
      limiteNoMes: env.EVO_MONTHLY_LIMIT,
      modo: env.EVO_MODE,
    });
  });
}
