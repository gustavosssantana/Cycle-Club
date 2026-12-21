import { randomInt } from "node:crypto";
import type { FastifyRequest } from "fastify";
import { AppError, type UserRole } from "@cycle-club/shared";
import { env } from "../../env.js";
import { prisma } from "../../lib/prisma.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { logAudit } from "../audit/audit.service.js";
import { generateTwoFactorCode, TWO_FA_EXPIRATION_MINUTES, TWO_FA_MAX_ATTEMPTS } from "./twofactor.js";
import { assertLoginNaoBloqueado, limparTentativasDeLogin, registrarTentativaDeLoginFalha } from "./login-lockout.js";
import { isDeviceRemembered, revogarTodosOsDispositivos } from "./device.js";

const SESSION_DURATION_DAYS = 14;

export interface AuthenticatedSubject {
  sessionId: string;
  role: UserRole;
  unitId: string;
  name: string;
  email: string;
  memberId?: string;
  staffId?: string;
}

export async function createLoginTicketAndSendCode(params: {
  subjectType: "MEMBER" | "STAFF";
  memberId?: string;
  staffId?: string;
  unitId: string;
  name: string;
  email: string;
  role: UserRole;
}): Promise<{ loginTicketId: string }> {
  const code = generateTwoFactorCode();
  const ticket = await prisma.loginTicket.create({
    data: {
      subjectType: params.subjectType,
      memberId: params.memberId,
      staffId: params.staffId,
      name: params.name,
      email: params.email,
      role: params.role,
      codeHash: await hashPassword(code),
      expiresAt: new Date(Date.now() + TWO_FA_EXPIRATION_MINUTES * 60_000),
    },
  });

  const { subject, bodyHtml } = await renderTemplate(params.unitId, "CODIGO_2FA", { nome: params.name, codigo: code });
  await getMailer().send({ to: { email: params.email, name: params.name }, subject, bodyHtml, template: "CODIGO_2FA" });
  printTwoFactorCodeInDev(params.email, code);

  return { loginTicketId: ticket.id };
}

export interface SubjectAutenticado {
  subjectType: "MEMBER" | "STAFF";
  memberId?: string;
  staffId?: string;
  unitId: string;
  name: string;
  email: string;
  role: UserRole;
}

export type ResultadoContinuarLogin =
  | { pulou2fa: true; auth: AuthenticatedSubject }
  | { pulou2fa: false; loginTicketId: string };

/**
 * MELHORIAS.md Fase 1: decide se pula o 2FA (aparelho já lembrado para
 * esta pessoa) ou manda o código por e-mail — essa decisão (política de
 * 2FA) morava nas 3 rotas de login (`auth.routes.ts`), repetida; agora
 * mora aqui e a rota só aplica o resultado (cookie de sessão + resposta).
 * Compartilhado pelas 3 portas de login (aluno/professor/gestão) —
 * EVO-CLIENTE.md, item 7.
 */
export async function decidirComoContinuarLogin(
  request: FastifyRequest,
  subject: SubjectAutenticado,
): Promise<ResultadoContinuarLogin> {
  const lembrado = await isDeviceRemembered(request, { memberId: subject.memberId, staffId: subject.staffId });
  if (lembrado) {
    const auth = await criarSessaoDireta(subject, { userAgent: request.headers["user-agent"], ip: request.ip }, "aparelho lembrado, sem 2FA");
    return { pulou2fa: true, auth };
  }

  const { loginTicketId } = await createLoginTicketAndSendCode(subject);
  return { pulou2fa: false, loginTicketId };
}

/**
 * Só confere senha e devolve quem é a pessoa — não decide ainda se pula ou
 * não o 2FA (isso é `decidirComoContinuarLogin`, abaixo). Separado de
 * propósito, para o chamador poder checar o aparelho lembrado entre a
 * senha e o 2FA sem duplicar a lógica de autenticação.
 */
/**
 * OPCAO-B.md, item 1: login 100% local — nunca chama `authenticateMember`
 * no EVO no dia a dia (só é consultado uma vez, no cadastro, ver
 * `signup.service.ts`). A senha vive só no nosso banco, igual ao staff.
 */
export async function autenticarAlunoPorSenha(email: string, senha: string): Promise<SubjectAutenticado> {
  assertLoginNaoBloqueado(email);

  const member = await prisma.member.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!member || !member.active) {
    registrarTentativaDeLoginFalha(email);
    throw AppError.credenciaisInvalidas();
  }

  const ok = await verifyPassword(senha, member.passwordHash);
  if (!ok) {
    registrarTentativaDeLoginFalha(email);
    throw AppError.credenciaisInvalidas();
  }
  limparTentativasDeLogin(email);

  return { subjectType: "MEMBER", memberId: member.id, unitId: member.unitId, name: member.name, email: member.email, role: "ALUNO" };
}

export async function autenticarStaffPorSenha(email: string, senha: string, allowedRoles: UserRole[]): Promise<SubjectAutenticado> {
  assertLoginNaoBloqueado(email);

  const staff = await prisma.staffUser.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!staff || !staff.active || !allowedRoles.includes(staff.role as UserRole)) {
    registrarTentativaDeLoginFalha(email);
    throw AppError.credenciaisInvalidas();
  }

  const ok = await verifyPassword(senha, staff.passwordHash);
  if (!ok) {
    registrarTentativaDeLoginFalha(email);
    throw AppError.credenciaisInvalidas();
  }
  limparTentativasDeLogin(email);

  return { subjectType: "STAFF", staffId: staff.id, unitId: staff.unitId, name: staff.name, email: staff.email, role: staff.role as UserRole };
}

export async function resendTwoFactorCode(loginTicketId: string): Promise<void> {
  const ticket = await prisma.loginTicket.findUnique({ where: { id: loginTicketId } });
  if (!ticket || ticket.consumedAt) throw AppError.naoEncontrado("Login não encontrado. Faça login novamente.");

  const code = generateTwoFactorCode();
  await prisma.loginTicket.update({
    where: { id: loginTicketId },
    data: { codeHash: await hashPassword(code), attempts: 0, expiresAt: new Date(Date.now() + TWO_FA_EXPIRATION_MINUTES * 60_000) },
  });

  const unitId = await resolveUnitId(ticket);
  const { subject, bodyHtml } = await renderTemplate(unitId, "CODIGO_2FA", { nome: ticket.name, codigo: code });
  await getMailer().send({ to: { email: ticket.email, name: ticket.name }, subject, bodyHtml, template: "CODIGO_2FA" });
  printTwoFactorCodeInDev(ticket.email, code);
}

/**
 * Ajuste pedido em FRONTEND.md (secao 2, item 6): em dev nao ha credenciais
 * reais do EVO ainda, entao o codigo tambem sai no terminal da API para
 * permitir o primeiro login (alem de ficar na Caixa de e-mails dev).
 */
function printTwoFactorCodeInDev(email: string, code: string): void {
  if (env.NODE_ENV !== "development") return;
  console.log(`[2FA] Codigo para ${email}: ${code}`);
}

async function resolveUnitId(ticket: { memberId: string | null; staffId: string | null }): Promise<string> {
  if (ticket.memberId) {
    const member = await prisma.member.findUniqueOrThrow({ where: { id: ticket.memberId } });
    return member.unitId;
  }
  if (ticket.staffId) {
    const staff = await prisma.staffUser.findUniqueOrThrow({ where: { id: ticket.staffId } });
    return staff.unitId;
  }
  return (await prisma.unit.findFirstOrThrow()).id;
}

export async function verifyTwoFactor(
  loginTicketId: string,
  codigo: string,
  meta: { userAgent?: string; ip?: string },
): Promise<AuthenticatedSubject> {
  const ticket = await prisma.loginTicket.findUnique({ where: { id: loginTicketId } });
  if (!ticket || ticket.consumedAt) throw AppError.naoEncontrado("Login não encontrado. Faça login novamente.");
  if (ticket.expiresAt < new Date()) throw AppError.regraNegocio("Código expirado. Peça um novo código.");
  if (ticket.attempts >= TWO_FA_MAX_ATTEMPTS) {
    throw new AppError("LIMITE_EXCEDIDO", "Número máximo de tentativas excedido. Faça login novamente.", 429);
  }

  const ok = await verifyPassword(codigo, ticket.codeHash);
  if (!ok) {
    await prisma.loginTicket.update({ where: { id: loginTicketId }, data: { attempts: { increment: 1 } } });
    throw new AppError("CODIGO_2FA_INVALIDO", "Código inválido.", 422);
  }

  await prisma.loginTicket.update({ where: { id: loginTicketId }, data: { consumedAt: new Date() } });
  const unitId = await resolveUnitId(ticket);

  const session = await prisma.session.create({
    data: {
      subjectType: ticket.subjectType,
      memberId: ticket.memberId,
      staffId: ticket.staffId,
      role: ticket.role,
      userAgent: meta.userAgent,
      ip: meta.ip,
      expiresAt: new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60_000),
    },
  });

  await logAudit({
    unitId,
    actorType: ticket.subjectType === "MEMBER" ? "MEMBER" : "STAFF",
    actorId: ticket.memberId ?? ticket.staffId ?? undefined,
    actorName: ticket.name,
    action: "LOGIN",
    entity: "Session",
    entityId: session.id,
    description: `${ticket.name} entrou como ${ticket.role}.`,
  });

  return {
    sessionId: session.id,
    role: ticket.role as UserRole,
    unitId,
    name: ticket.name,
    email: ticket.email,
    memberId: ticket.memberId ?? undefined,
    staffId: ticket.staffId ?? undefined,
  };
}

export async function logout(sessionId: string): Promise<void> {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt) return;
  await prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });

  const unitId = await resolveUnitId(session);
  await logAudit({
    unitId,
    actorType: session.subjectType === "MEMBER" ? "MEMBER" : "STAFF",
    actorId: session.memberId ?? session.staffId ?? undefined,
    actorName: "—",
    action: "LOGOUT",
    entity: "Session",
    entityId: session.id,
    description: "Saiu da conta.",
  });
}

export async function loadSession(sessionId: string): Promise<AuthenticatedSubject | null> {
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;

  if (session.memberId) {
    const member = await prisma.member.findUnique({ where: { id: session.memberId } });
    if (!member || !member.active) return null;
    return {
      sessionId,
      role: "ALUNO",
      unitId: member.unitId,
      name: member.name,
      email: member.email,
      memberId: member.id,
    };
  }

  if (session.staffId) {
    const staff = await prisma.staffUser.findUnique({ where: { id: session.staffId } });
    if (!staff || !staff.active) return null;
    return {
      sessionId,
      role: staff.role as UserRole,
      unitId: staff.unitId,
      name: staff.name,
      email: staff.email,
      staffId: staff.id,
    };
  }

  return null;
}

/**
 * OPCAO-B.md, item 1: "esqueci a senha" 100% local, por e-mail — não usa
 * mais `EvoClient.resetPassword` (que seguia o fluxo do EVO).
 */
export async function requestAlunoPasswordReset(email: string): Promise<void> {
  const member = await prisma.member.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (!member) return; // nunca revela se o e-mail existe

  const tempPassword = `Cc${randomInt(100_000, 999_999)}`;
  await prisma.member.update({ where: { id: member.id }, data: { passwordHash: await hashPassword(tempPassword) } });
  // SEGURANCA.md item A2: trocar a senha derruba as outras sessões — se foi
  // redefinida porque alguém mais tinha acesso à conta, essa pessoa não
  // continua logada em outro aparelho com a sessão antiga.
  await sairDeTodosOsAparelhos({ memberId: member.id });

  const { subject, bodyHtml } = await renderTemplate(member.unitId, "REDEFINIR_SENHA", { nome: member.name, senhaTemporaria: tempPassword });
  await getMailer().send({ to: { email: member.email, name: member.name }, subject, bodyHtml, template: "REDEFINIR_SENHA" });
}

/**
 * "Sair de todos os aparelhos" (EVO-CLIENTE.md item 7) — revoga todos os
 * tokens de "lembrar aparelho" da pessoa (não só o deste navegador) e
 * todas as sessões ativas, para forçar login (com 2FA) de novo em
 * qualquer lugar.
 */
export async function sairDeTodosOsAparelhos(subject: { memberId?: string; staffId?: string }): Promise<void> {
  await revogarTodosOsDispositivos(subject);
  await prisma.session.updateMany({
    where: { memberId: subject.memberId, staffId: subject.staffId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Atalho de login so para teste manual (EVO.md, Etapa 5) — pula senha e
 * 2FA e loga direto na primeira conta de teste daquele perfil. As duas
 * condicoes (`NODE_ENV=development` E `DEV_SKIP_2FA=true`) sao checadas
 * aqui de novo, mesmo a rota ja checando, porque esta funcao tambem pode
 * ser chamada direto em teste — nunca deve existir um caminho de codigo
 * que pule o 2FA sem as duas condicoes.
 */
export async function loginRapidoDev(
  role: UserRole,
  meta: { userAgent?: string; ip?: string },
): Promise<AuthenticatedSubject> {
  if (env.NODE_ENV !== "development" || !env.DEV_SKIP_2FA) {
    throw AppError.naoEncontrado("Rota não encontrada.");
  }

  // Mesmas contas de teste documentadas no README ("Logins de teste"), para
  // o atalho sempre logar em alguém previsível (nunca "o primeiro que
  // existir no banco", que mudaria conforme o seed evolui).
  const TEST_LOGINS: Record<UserRole, string> = {
    ALUNO: "pedro.teste@cycleclub.com.br",
    PROFESSOR: "ana.professora@cycleclub.com.br",
    ADMIN: "carla.admin@cycleclub.com.br",
    FINANCEIRO: "bruno.financeiro@cycleclub.com.br",
  };
  const email = TEST_LOGINS[role];

  if (role === "ALUNO") {
    const member = await prisma.member.findUniqueOrThrow({ where: { email } });
    return criarSessaoDireta(
      { subjectType: "MEMBER", memberId: member.id, role, name: member.name, email: member.email },
      meta,
      "atalho de dev, sem 2FA",
    );
  }

  const staff = await prisma.staffUser.findUniqueOrThrow({ where: { email } });
  return criarSessaoDireta(
    { subjectType: "STAFF", staffId: staff.id, role, name: staff.name, email: staff.email },
    meta,
    "atalho de dev, sem 2FA",
  );
}

/**
 * Cria a sessão sem passar por 2FA — usado pelo atalho de dev
 * (`loginRapidoDev`) e pelo "aparelho lembrado" (EVO-CLIENTE.md item 7).
 * `motivoAuditoria` só muda o texto do log de auditoria, para distinguir
 * os dois casos depois.
 */
export async function criarSessaoDireta(
  ticket: { subjectType: "MEMBER" | "STAFF"; memberId?: string; staffId?: string; role: UserRole; name: string; email: string },
  meta: { userAgent?: string; ip?: string },
  motivoAuditoria: string,
): Promise<AuthenticatedSubject> {
  const unitId = await resolveUnitId({ memberId: ticket.memberId ?? null, staffId: ticket.staffId ?? null });

  const session = await prisma.session.create({
    data: {
      subjectType: ticket.subjectType,
      memberId: ticket.memberId,
      staffId: ticket.staffId,
      role: ticket.role,
      userAgent: meta.userAgent,
      ip: meta.ip,
      expiresAt: new Date(Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60_000),
    },
  });

  await logAudit({
    unitId,
    actorType: ticket.subjectType === "MEMBER" ? "MEMBER" : "STAFF",
    actorId: ticket.memberId ?? ticket.staffId ?? undefined,
    actorName: ticket.name,
    action: "LOGIN",
    entity: "Session",
    entityId: session.id,
    description: `${ticket.name} entrou como ${ticket.role} (${motivoAuditoria}).`,
  });

  return {
    sessionId: session.id,
    role: ticket.role,
    unitId,
    name: ticket.name,
    email: ticket.email,
    memberId: ticket.memberId,
    staffId: ticket.staffId,
  };
}
