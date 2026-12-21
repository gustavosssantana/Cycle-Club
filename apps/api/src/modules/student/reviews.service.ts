import type { AvaliarAulaInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";

export async function avaliarAula(memberId: string, bookingId: string, input: AvaliarAulaInput) {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { rating: true } });
  if (!booking || booking.memberId !== memberId) throw AppError.naoEncontrado("Reserva não encontrada.");
  if (booking.status !== "PRESENTE") throw AppError.regraNegocio("Só é possível avaliar aulas em que você esteve presente.");
  if (booking.rating) throw AppError.conflito("Essa aula já foi avaliada.");

  return prisma.classRating.create({
    data: {
      sessionId: booking.sessionId,
      memberId,
      bookingId,
      nota: input.nota,
      comentario: input.comentario,
    },
  });
}
