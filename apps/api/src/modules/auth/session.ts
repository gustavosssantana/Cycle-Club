import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError, type UserRole } from "@cycle-club/shared";
import { env } from "../../env.js";
import { loadSession, type AuthenticatedSubject } from "./auth.service.js";

export const SESSION_COOKIE = "cycle_session";
const SESSION_COOKIE_MAX_AGE_SECONDS = 14 * 24 * 60 * 60;

declare module "fastify" {
  interface FastifyRequest {
    auth?: AuthenticatedSubject;
  }
}

export function setSessionCookie(reply: FastifyReply, sessionId: string): void {
  reply.setCookie(SESSION_COOKIE, sessionId, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    signed: true,
    maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(SESSION_COOKIE, { path: "/" });
}

function readSessionId(request: FastifyRequest): string | null {
  const raw = request.cookies[SESSION_COOKIE];
  if (!raw) return null;
  const unsigned = request.unsignCookie(raw);
  return unsigned.valid && unsigned.value ? unsigned.value : null;
}

/**
 * Preenche `request.auth` quando ha uma sessao valida, sem exigir — util
 * para rotas publicas que mudam de comportamento se o visitante estiver
 * logado (ex.: aula experimental). Nunca lanca erro.
 */
export async function attachAuthIfPresent(request: FastifyRequest): Promise<void> {
  const sessionId = readSessionId(request);
  if (!sessionId) return;
  const auth = await loadSession(sessionId);
  if (auth) request.auth = auth;
}

/**
 * Fabrica um `preHandler` que exige sessao valida (e, se informado, um dos
 * papeis permitidos). O `memberId`/`staffId` usados pelo resto das rotas
 * SEMPRE vem daqui — nunca de algo que o navegador mandou no corpo/query,
 * como pede a secao 4 do CLAUDE.md.
 */
export function requireAuth(allowedRoles?: UserRole[]) {
  return async function requireAuthHandler(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const sessionId = readSessionId(request);
    if (!sessionId) throw AppError.naoAutenticado();

    const auth = await loadSession(sessionId);
    if (!auth) throw AppError.naoAutenticado("Sessão expirada. Faça login novamente.");

    if (allowedRoles && !allowedRoles.includes(auth.role)) {
      throw AppError.naoAutorizado();
    }

    request.auth = auth;
  };
}
