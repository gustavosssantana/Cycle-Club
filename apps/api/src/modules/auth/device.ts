import { randomBytes, createHash } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { env } from "../../env.js";
import { prisma } from "../../lib/prisma.js";

/**
 * "Lembrar este aparelho por 30 dias" (EVO-CLIENTE.md, item 7) — guarda só
 * o hash do token no banco (nunca o valor cru), pra poder revogar de
 * verdade (gestão ou o próprio aluno em "sair de todos os aparelhos") sem
 * depender só da assinatura do cookie. A assinatura (httpOnly + signed)
 * garante que o valor não foi adulterado; o hash no banco garante que dá
 * pra desligar um token específico mesmo que o cookie ainda exista no
 * navegador.
 */
export const DEVICE_COOKIE = "cycle_device";
const DEVICE_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function setRememberedDeviceCookie(
  reply: FastifyReply,
  subject: { memberId?: string; staffId?: string },
  meta: { userAgent?: string; ip?: string },
): Promise<void> {
  const token = randomBytes(32).toString("hex");
  await prisma.rememberedDevice.create({
    data: {
      memberId: subject.memberId,
      staffId: subject.staffId,
      tokenHash: hashToken(token),
      userAgent: meta.userAgent,
      ip: meta.ip,
      expiresAt: new Date(Date.now() + DEVICE_COOKIE_MAX_AGE_SECONDS * 1000),
    },
  });

  reply.setCookie(DEVICE_COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    signed: true,
    maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearRememberedDeviceCookie(reply: FastifyReply): void {
  reply.clearCookie(DEVICE_COOKIE, { path: "/" });
}

/**
 * Confere se o aparelho (cookie) já foi lembrado PARA ESTA MESMA PESSOA
 * (member ou staff específico que está tentando logar agora) — nunca
 * aceita um cookie válido de outra conta para pular o 2FA desta.
 */
export async function isDeviceRemembered(
  request: FastifyRequest,
  subject: { memberId?: string; staffId?: string },
): Promise<boolean> {
  const raw = request.cookies[DEVICE_COOKIE];
  if (!raw) return false;
  const unsigned = request.unsignCookie(raw);
  if (!unsigned.valid || !unsigned.value) return false;

  const device = await prisma.rememberedDevice.findUnique({ where: { tokenHash: hashToken(unsigned.value) } });
  if (!device || device.revokedAt || device.expiresAt < new Date()) return false;

  return subject.memberId ? device.memberId === subject.memberId : device.staffId === subject.staffId;
}

/** "Sair de todos os aparelhos" — revoga todos os tokens da pessoa, não só o deste navegador. */
export async function revogarTodosOsDispositivos(subject: { memberId?: string; staffId?: string }): Promise<void> {
  await prisma.rememberedDevice.updateMany({
    where: { memberId: subject.memberId, staffId: subject.staffId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
