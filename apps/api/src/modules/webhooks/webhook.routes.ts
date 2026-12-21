import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { env } from "../../env.js";
import { processarWebhook } from "./webhook.service.js";

const webhookBodySchema = z.object({
  eventType: z.enum(["RESERVA", "VENDA", "PRESENCA", "CADASTRO"]),
  payload: z.record(z.string(), z.unknown()).default({}),
});

const webhookQuerySchema = z.object({ secret: z.string().optional().default("") });

/** SEGURANCA.md item A9: compara em tempo constante pra não dar pista do segredo certo por timing. */
function segredoValido(recebido: string): boolean {
  if (!env.EVO_WEBHOOK_SECRET) return false;
  const esperado = Buffer.from(env.EVO_WEBHOOK_SECRET);
  const dado = Buffer.from(recebido);
  if (esperado.length !== dado.length) return false;
  return timingSafeEqual(esperado, dado);
}

/**
 * EVO: POST /api/v1/webhook registra esta URL; EVO chama de volta aqui.
 * SEGURANCA.md item A9: exige o segredo (`?secret=...`, cadastrado junto da
 * URL no EVO) — sem isso, qualquer um na internet podia forjar "venda paga"
 * pra uma venda Pix pendente. Corpo pequeno de propósito (evento de webhook
 * é só alguns campos; 10kb é generoso) pra não servir de alvo de payload
 * gigante.
 */
export async function webhookRoutes(app: FastifyInstance) {
  app.post(
    "/webhooks/evo",
    { schema: { tags: ["dev"] }, bodyLimit: 10_000 },
    async (request, reply) => {
      const query = webhookQuerySchema.parse(request.query);
      if (!segredoValido(query.secret)) {
        reply.status(401).send({ error: { code: "NAO_AUTORIZADO", message: "Segredo do webhook inválido ou ausente." } });
        return;
      }
      const body = webhookBodySchema.parse(request.body);
      await processarWebhook(body.eventType, body.payload);
      reply.status(200).send({ ok: true });
    },
  );
}
