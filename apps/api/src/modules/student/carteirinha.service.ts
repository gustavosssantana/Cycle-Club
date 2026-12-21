import { createHmac, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { env } from "../../env.js";
import { toSpTimeString } from "../../lib/datetime.js";

export interface CarteirinhaDTO {
  nome: string;
  fotoUrl: string | null;
  qrCodeDataUrl: string;
  /** Mesmo conteúdo do QR, em texto — pro professor digitar quando não dá pra escanear. */
  codigo: string;
  proximaAula: {
    sessionId: string;
    data: string;
    horaInicio: string;
    atividade: string;
    tema?: string;
    professor: string;
  } | null;
}

/**
 * REDESIGN-4.md item 5(b): carteirinha digital com QR, alternativa ao toque
 * manual do professor na lista da aula. O QR carrega só `memberId` + uma
 * assinatura HMAC (mesmo SESSION_SECRET da sessão de login) — o professor
 * escaneia, a API confere a assinatura e acha a reserva pelo `sessionId` da
 * aula que ele tem aberta, sem precisar guardar token nenhum no banco.
 */
function assinar(memberId: string): string {
  return createHmac("sha256", env.SESSION_SECRET).update(memberId).digest("hex").slice(0, 16);
}

export function gerarCodigoCarteirinha(memberId: string): string {
  return `${memberId}.${assinar(memberId)}`;
}

export function verificarCodigoCarteirinha(codigo: string): string | null {
  const [memberId, assinatura] = codigo.split(".");
  if (!memberId || !assinatura) return null;
  const esperado = assinar(memberId);
  const bufA = Buffer.from(assinatura);
  const bufB = Buffer.from(esperado);
  if (bufA.length !== bufB.length || !timingSafeEqual(bufA, bufB)) return null;
  return memberId;
}

export async function carteirinha(memberId: string): Promise<CarteirinhaDTO> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });

  const proximaBooking = await prisma.booking.findFirst({
    where: { memberId, status: "RESERVADA", session: { startsAt: { gte: new Date() } } },
    include: { session: { include: { activity: true, teacher: true } } },
    orderBy: { session: { startsAt: "asc" } },
  });

  const codigo = gerarCodigoCarteirinha(memberId);
  const qrCodeDataUrl = await QRCode.toDataURL(codigo, { width: 320, margin: 1, color: { dark: "#161420", light: "#ECECEC" } });

  return {
    nome: member.name,
    fotoUrl: member.photoUrl,
    qrCodeDataUrl,
    codigo,
    proximaAula: proximaBooking
      ? {
          sessionId: proximaBooking.session.id,
          data: proximaBooking.session.startsAt.toISOString().slice(0, 10),
          horaInicio: toSpTimeString(proximaBooking.session.startsAt),
          atividade: proximaBooking.session.activity.name,
          tema: proximaBooking.session.theme ?? undefined,
          professor: proximaBooking.session.teacher.name,
        }
      : null,
  };
}

/** Acha a reserva do dono do QR nesta aula específica — quem marca a presença de fato é `marcarPresenca` (mesma função do toque manual). */
export async function acharReservaPorQrCode(sessionId: string, codigo: string): Promise<{ bookingId: string; nome: string }> {
  const memberId = verificarCodigoCarteirinha(codigo);
  if (!memberId) throw AppError.regraNegocio("Código inválido ou ilegível. Peça pro aluno abrir a carteirinha de novo.");

  const booking = await prisma.booking.findFirst({
    where: { sessionId, memberId, status: "RESERVADA" },
    include: { member: true },
  });
  if (!booking || !booking.member) {
    throw AppError.regraNegocio("Esse aluno não tem reserva nesta aula.");
  }

  return { bookingId: booking.id, nome: booking.member.name };
}
