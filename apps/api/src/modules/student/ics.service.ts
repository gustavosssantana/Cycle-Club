import { createEvent } from "ics";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";

function toIcsUtcArray(date: Date): [number, number, number, number, number] {
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes()];
}

export async function gerarIcsDaReserva(memberId: string, bookingId: string): Promise<string> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { session: { include: { activity: true, teacher: true } } },
  });
  if (!booking || booking.memberId !== memberId) throw AppError.naoEncontrado("Reserva não encontrada.");

  const { error, value } = createEvent({
    start: toIcsUtcArray(booking.session.startsAt),
    startInputType: "utc",
    end: toIcsUtcArray(booking.session.endsAt),
    endInputType: "utc",
    title: `${booking.session.activity.name} — Cycle Club`,
    description: `Aula de ${booking.session.activity.name} com ${booking.session.teacher.name}.`,
    location: booking.session.room ?? "Cycle Club",
  });

  if (error || !value) throw new Error(`Falha ao gerar o arquivo .ics: ${error?.message ?? "erro desconhecido"}`);
  return value;
}
