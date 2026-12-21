import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  alunoLoginSchema,
  atualizarTemaSchema,
  cadastroAlunoSchema,
  confirmarCadastroSchema,
  esqueciSenhaSchema,
  loginRapidoDevSchema,
  reenviar2faSchema,
  reenviarCadastroSchema,
  staffLoginSchema,
  verificar2faSchema,
} from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import {
  autenticarAlunoPorSenha,
  autenticarStaffPorSenha,
  decidirComoContinuarLogin,
  loginRapidoDev,
  logout,
  requestAlunoPasswordReset,
  resendTwoFactorCode,
  sairDeTodosOsAparelhos,
  verifyTwoFactor,
  type SubjectAutenticado,
} from "./auth.service.js";
import { confirmarCadastro, iniciarCadastro, reenviarCodigoCadastro } from "./signup.service.js";
import { clearSessionCookie, requireAuth, setSessionCookie, SESSION_COOKIE } from "./session.js";
import { setRememberedDeviceCookie } from "./device.js";
import { env } from "../../env.js";

/**
 * REDESIGN-4.md item 2: lê o tema salvo na conta (Member ou StaffUser) pra
 * devolver junto da resposta de login/`/auth/me` — o front usa isso pra
 * reconciliar com a preferência local do aparelho (ver `theme-context.tsx`).
 */
async function buscarTemaPreferido(auth: { memberId?: string; staffId?: string }): Promise<string | null> {
  if (auth.memberId) {
    const member = await prisma.member.findUnique({ where: { id: auth.memberId }, select: { temaPreferido: true } });
    return member?.temaPreferido ?? null;
  }
  if (auth.staffId) {
    const staff = await prisma.staffUser.findUnique({ where: { id: auth.staffId }, select: { temaPreferido: true } });
    return staff?.temaPreferido ?? null;
  }
  return null;
}

/**
 * Traduz a decisão de `decidirComoContinuarLogin` (auth.service.ts) pra
 * HTTP: cookie de sessão + corpo da resposta. Compartilhado pelas 3
 * portas de login (aluno/professor/gestão) — EVO-CLIENTE.md, item 7.
 */
async function continuarLoginAposSenha(request: FastifyRequest, reply: FastifyReply, subject: SubjectAutenticado) {
  const resultado = await decidirComoContinuarLogin(request, subject);
  if (resultado.pulou2fa) {
    setSessionCookie(reply, resultado.auth.sessionId);
    const temaPreferido = await buscarTemaPreferido(resultado.auth);
    reply
      .status(200)
      .send({ pulou2fa: true, role: resultado.auth.role, nome: resultado.auth.name, email: resultado.auth.email, temaPreferido });
    return;
  }
  reply.status(200).send({ pulou2fa: false, loginTicketId: resultado.loginTicketId });
}

// SEGURANCA.md item A7: a conta já trava sozinha depois de 5 tentativas
// erradas (senha ou código) — isso é POR CONTA. Sem limite por IP também,
// dava pra tentar senha em várias contas diferentes sem parar, ou pedir
// "esqueci a senha"/reenvio de código repetidamente pro e-mail de outra
// pessoa (incomoda a vítima e estoura a cota do Resend). Mais apertado nas
// rotas que mandam e-mail do que nas que só checam senha/código.
const LOGIN_RATE_LIMIT = { max: 10, timeWindow: "1 minute" };
// Mais generoso que o "ideal" pra abuso de 1 pessoa só, porque todo mundo
// atrás do mesmo IP (rede do próprio estúdio, wifi público) compartilha
// esse limite — ainda bem abaixo do que um spam automatizado precisaria.
const EMAIL_SENDING_RATE_LIMIT = { max: 20, timeWindow: "15 minutes" };

export async function authRoutes(app: FastifyInstance) {
  app.post(
    "/auth/aluno/login",
    { schema: { tags: ["auth"] }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => {
      const body = alunoLoginSchema.parse(request.body);
      const subject = await autenticarAlunoPorSenha(body.email, body.senha);
      await continuarLoginAposSenha(request, reply, subject);
    },
  );

  app.post(
    "/auth/professor/login",
    { schema: { tags: ["auth"] }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => {
      const body = staffLoginSchema.parse(request.body);
      const subject = await autenticarStaffPorSenha(body.email, body.senha, ["PROFESSOR"]);
      await continuarLoginAposSenha(request, reply, subject);
    },
  );

  app.post(
    "/auth/gestao/login",
    { schema: { tags: ["auth"] }, config: { rateLimit: LOGIN_RATE_LIMIT } },
    async (request, reply) => {
      const body = staffLoginSchema.parse(request.body);
      const subject = await autenticarStaffPorSenha(body.email, body.senha, ["ADMIN", "FINANCEIRO"]);
      await continuarLoginAposSenha(request, reply, subject);
    },
  );

  app.post(
    "/auth/aluno/esqueci-senha",
    { schema: { tags: ["auth"] }, config: { rateLimit: EMAIL_SENDING_RATE_LIMIT } },
    async (request, reply) => {
      const body = esqueciSenhaSchema.parse(request.body);
      await requestAlunoPasswordReset(body.email);
      reply.status(200).send({ ok: true });
    },
  );

  // --- Cadastro local (OPCAO-B.md, item 2) ------------------------------------
  app.post(
    "/auth/aluno/cadastro",
    { schema: { tags: ["auth"] }, config: { rateLimit: EMAIL_SENDING_RATE_LIMIT } },
    async (request, reply) => {
      const body = cadastroAlunoSchema.parse(request.body);
      const result = await iniciarCadastro(body);
      reply.status(201).send(result);
    },
  );

  app.post(
    "/auth/aluno/cadastro/reenviar",
    { schema: { tags: ["auth"] }, config: { rateLimit: EMAIL_SENDING_RATE_LIMIT } },
    async (request, reply) => {
      const body = reenviarCadastroSchema.parse(request.body);
      await reenviarCodigoCadastro(body.cadastroId);
      reply.status(200).send({ ok: true });
    },
  );

  app.post("/auth/aluno/cadastro/confirmar", { schema: { tags: ["auth"] } }, async (request, reply) => {
    const body = confirmarCadastroSchema.parse(request.body);
    const { auth, vinculadoAlunoExistente } = await confirmarCadastro(body.cadastroId, body.codigo, {
      userAgent: request.headers["user-agent"],
      ip: request.ip,
    });
    setSessionCookie(reply, auth.sessionId);
    const temaPreferido = await buscarTemaPreferido(auth);
    reply.status(200).send({ role: auth.role, nome: auth.name, email: auth.email, temaPreferido, vinculadoAlunoExistente });
  });

  app.post(
    "/auth/reenviar-2fa",
    { schema: { tags: ["auth"] }, config: { rateLimit: EMAIL_SENDING_RATE_LIMIT } },
    async (request, reply) => {
      const body = reenviar2faSchema.parse(request.body);
      await resendTwoFactorCode(body.loginTicketId);
      reply.status(200).send({ ok: true });
    },
  );

  app.post("/auth/verificar-2fa", { schema: { tags: ["auth"] }, config: { rateLimit: LOGIN_RATE_LIMIT } }, async (request, reply) => {
    const body = verificar2faSchema.parse(request.body);
    const meta = { userAgent: request.headers["user-agent"], ip: request.ip };
    const auth = await verifyTwoFactor(body.loginTicketId, body.codigo, meta);
    setSessionCookie(reply, auth.sessionId);
    // EVO-CLIENTE.md item 7: "lembrar este aparelho por 30 dias".
    if (body.lembrarAparelho) {
      await setRememberedDeviceCookie(reply, { memberId: auth.memberId, staffId: auth.staffId }, meta);
    }
    const temaPreferido = await buscarTemaPreferido(auth);
    reply.status(200).send({ role: auth.role, nome: auth.name, email: auth.email, temaPreferido });
  });

  /** Diz ao front se deve mostrar os botões de login rápido (Etapa 5 do EVO.md). */
  app.get("/auth/dev/disponivel", { schema: { tags: ["auth"] } }, async (_request, reply) => {
    reply.status(200).send({ disponivel: env.NODE_ENV === "development" && env.DEV_SKIP_2FA });
  });

  /**
   * Atalho de login so para teste manual, nunca em produção (EVO.md, Etapa
   * 5) — ver guarda dupla em `loginRapidoDev` (NODE_ENV e DEV_SKIP_2FA).
   */
  app.post("/auth/dev/login-rapido", { schema: { tags: ["auth"] } }, async (request, reply) => {
    const body = loginRapidoDevSchema.parse(request.body);
    const auth = await loginRapidoDev(body.papel, { userAgent: request.headers["user-agent"], ip: request.ip });
    setSessionCookie(reply, auth.sessionId);
    const temaPreferido = await buscarTemaPreferido(auth);
    reply.status(200).send({ role: auth.role, nome: auth.name, email: auth.email, temaPreferido });
  });

  app.post("/auth/logout", { schema: { tags: ["auth"] } }, async (request, reply) => {
    const sessionId = request.cookies[SESSION_COOKIE];
    if (sessionId) {
      const unsigned = request.unsignCookie(sessionId);
      if (unsigned.valid && unsigned.value) await logout(unsigned.value);
    }
    clearSessionCookie(reply);
    reply.status(200).send({ ok: true });
  });

  app.get("/auth/me", { schema: { tags: ["auth"] }, preHandler: requireAuth() }, async (request, reply) => {
    const auth = request.auth!;
    const temaPreferido = await buscarTemaPreferido(auth);
    reply.status(200).send({ role: auth.role, nome: auth.name, email: auth.email, temaPreferido });
  });

  /**
   * REDESIGN-4.md item 2: grava o tema Dia/Noite escolhido na própria
   * conta (além do localStorage do aparelho, feito só no front), pra
   * persistir entre aparelhos diferentes do mesmo aluno/professor/gestor.
   */
  app.put("/auth/me/tema", { schema: { tags: ["auth"] }, preHandler: requireAuth() }, async (request, reply) => {
    const auth = request.auth!;
    const { tema } = atualizarTemaSchema.parse(request.body);
    if (auth.memberId) {
      await prisma.member.update({ where: { id: auth.memberId }, data: { temaPreferido: tema } });
    } else if (auth.staffId) {
      await prisma.staffUser.update({ where: { id: auth.staffId }, data: { temaPreferido: tema } });
    }
    reply.status(200).send({ temaPreferido: tema });
  });

  /**
   * "Sair de todos os aparelhos" (EVO-CLIENTE.md item 7) — revoga todo
   * "lembrar aparelho" e toda sessão ativa da própria pessoa (não só a
   * deste navegador), inclusive esta.
   */
  app.post("/auth/dispositivos/sair-de-todos", { schema: { tags: ["auth"] }, preHandler: requireAuth() }, async (request, reply) => {
    const auth = request.auth!;
    await sairDeTodosOsAparelhos({ memberId: auth.memberId, staffId: auth.staffId });
    clearSessionCookie(reply);
    reply.status(200).send({ ok: true });
  });
}
