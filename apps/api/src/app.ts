import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { AppError, ERROR_CODES } from "@cycle-club/shared";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { env } from "./env.js";
import { ensureUploadsDirs, UPLOADS_DIR } from "./lib/uploads.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { agendaRoutes } from "./modules/agenda/agenda.routes.js";
import { checkoutRoutes } from "./modules/checkout/checkout.routes.js";
import { specialEventsRoutes } from "./modules/checkout/special-events.routes.js";
import { studentRoutes } from "./modules/student/student.routes.js";
import { experimentalRoutes } from "./modules/student/experimental.routes.js";
import { teacherRoutes } from "./modules/teacher/teacher.routes.js";
import { managementRoutes } from "./modules/management/management.routes.js";
import { devRoutes } from "./modules/management/dev.routes.js";
import { webhookRoutes } from "./modules/webhooks/webhook.routes.js";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger:
      env.NODE_ENV === "test"
        ? false
        : {
            transport:
              env.NODE_ENV === "development"
                ? { target: "pino-pretty", options: { translateTime: "HH:MM:ss", ignore: "pid,hostname" } }
                : undefined,
          },
  });

  // IMPORTANTE: setErrorHandler/setNotFoundHandler ficam antes de qualquer
  // app.register(...) de rotas. O Fastify resolve o error handler de um
  // plugin encapsulado no momento do register — registrar rotas antes
  // faria elas usarem o handler padrao do Fastify, ignorando o nosso
  // formato de erro { error: { code, message } }.
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      reply.status(error.statusCode).send(error.toBody());
      return;
    }

    if (error instanceof ZodError) {
      reply.status(422).send({
        error: {
          code: ERROR_CODES.VALIDACAO,
          message: "Dados invalidos.",
          details: error.flatten(),
        },
      });
      return;
    }

    // Fastify 5: o erro do handler agora chega tipado como `unknown` (antes
    // era `FastifyError`) — precisa de `instanceof Error` antes de checar
    // propriedades extras como `statusCode`.
    if (error instanceof Error && "statusCode" in error) {
      const statusCode = (error as { statusCode?: unknown }).statusCode;
      if (typeof statusCode === "number" && statusCode < 500) {
        reply.status(statusCode).send({
          error: { code: ERROR_CODES.VALIDACAO, message: error.message },
        });
        return;
      }
    }

    request.log.error(error);
    reply.status(500).send({
      error: { code: ERROR_CODES.ERRO_INTERNO, message: "Erro interno. Tente novamente mais tarde." },
    });
  });

  app.setNotFoundHandler((_request, reply) => {
    reply.status(404).send({
      error: { code: ERROR_CODES.NAO_ENCONTRADO, message: "Rota nao encontrada." },
    });
  });

  await app.register(cors, {
    origin: env.APP_URL,
    credentials: true,
    // @fastify/cors 11 (Fastify 5): o `methods` padrão do plugin mudou e
    // passou a bloquear PUT no preflight — métodos explícitos aqui pra não
    // depender de novo do default do plugin numa troca de versão futura.
    methods: ["GET", "POST", "PUT", "DELETE"],
  });

  /**
   * SEGURANCA.md item A7: limite global por IP contra abuso/DoS básico.
   * As rotas sensíveis (login, cadastro, 2FA, "esqueci a senha") têm um
   * limite mais apertado próprio (ver `config.rateLimit` em cada rota) —
   * o bloqueio de 5 tentativas por conta já existe, mas isso é POR CONTA;
   * sem limite por IP, dava pra tentar senha em muitas contas diferentes
   * sem parar, ou espalhar e-mail de "esqueci a senha"/reenvio de código
   * pra estourar a cota do Resend.
   */
  await app.register(rateLimit, { global: true, max: 300, timeWindow: "1 minute" });

  /**
   * SEGURANCA.md item A8: cabeçalhos de segurança padrão (X-Frame-Options,
   * X-Content-Type-Options, Referrer-Policy, HSTS, Permissions-Policy e
   * CSP). `script-src`/`style-src` precisam de `'unsafe-inline'` porque o
   * `/docs` (Swagger UI) usa script/estilo inline no próprio HTML que ele
   * serve — sem isso a página de documentação quebra. O resto da API só
   * devolve JSON, então a CSP não muda nada ali, só protege a página /docs.
   */
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
      },
    },
  });

  // O helmet 7 (usado pelo @fastify/helmet 11, compatível com Fastify 4) não
  // tem mais o middleware de Permissions-Policy — seta na mão. Nada neste
  // sistema usa camera/microfone/geolocalização, então nega os três.
  app.addHook("onSend", (_request, reply, payload, done) => {
    reply.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    done(null, payload);
  });

  await app.register(cookie, {
    secret: env.SESSION_SECRET,
  });

  // PLANOS.md item 3: upload das "Fotos do projeto" pela gestão, guardado
  // em disco local (sem nuvem) e servido como arquivo estático.
  await ensureUploadsDirs();
  await app.register(multipart, { limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
  await app.register(fastifyStatic, { root: UPLOADS_DIR, prefix: "/uploads/" });

  await app.register(swagger, {
    openapi: {
      info: {
        title: "Cycle Club API",
        description: "API da plataforma Cycle Club (bike indoor, HIIT, Bootcamp e Gym).",
        version: "0.1.0",
      },
      tags: [
        { name: "auth", description: "Autenticacao e sessao" },
        { name: "agenda", description: "Agenda, reservas e mapa da sala" },
        { name: "checkout", description: "Carrinho, cupons e pagamento" },
        { name: "aluno", description: "Area do aluno" },
        { name: "professor", description: "Area do professor" },
        { name: "gestao", description: "Area de gestao e relatorios" },
        { name: "dev", description: "Ferramentas de desenvolvimento (so em NODE_ENV=development)" },
      ],
    },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });

  app.get("/health", async () => ({ status: "ok", ambiente: env.NODE_ENV }));

  await app.register(authRoutes);
  await app.register(agendaRoutes);
  await app.register(checkoutRoutes);
  await app.register(specialEventsRoutes);
  await app.register(studentRoutes);
  await app.register(experimentalRoutes);
  await app.register(teacherRoutes);
  await app.register(managementRoutes);
  await app.register(devRoutes);
  await app.register(webhookRoutes);

  return app;
}
