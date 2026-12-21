import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { assertTeacherOwnsSession } from "./classes.service.js";

const MILESTONES = [10, 50, 100, 250, 500, 1000];

export async function marcarPresenca(
  staffId: string,
  bookingId: string,
  status: "PRESENTE" | "FALTA",
): Promise<{ marco: number | null }> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, include: { member: true } });
  if (!booking) throw AppError.naoEncontrado("Reserva não encontrada.");
  await assertTeacherOwnsSession(staffId, booking.sessionId);
  if (!booking.member) throw AppError.regraNegocio("Essa reserva é de um convidado — não há presença a marcar.");

  const settings = await prisma.settings.findUniqueOrThrow({ where: { unitId: booking.member.unitId } });

  // OPCAO-B.md item 7: presença é SEMPRE marcada no nosso sistema
  // (fonte da verdade); enviar pro EVO é opcional, desligado por padrão —
  // cada chamada ao EVO tem custo, e a gestão pode não precisar que o EVO
  // saiba disso em tempo real.
  if (settings.syncAttendanceToEvo) {
    const evoClient = getEvoClient();
    // Em live, o EVO conhece a reserva pelo `evoBookingId` dele, não pelo
    // nosso id local.
    await evoClient.setAttendance(booking.evoBookingId ?? bookingId, status === "PRESENTE" ? 0 : 1);
  }
  await prisma.booking.update({ where: { id: bookingId }, data: { status, attendanceSetAt: new Date() } });

  if (status !== "PRESENTE") return { marco: null };

  // Fitcoins são o sistema de pontos/recompensa DO EVO — mesma chave do
  // toggle acima (dispara junto com a presença, e é uma chamada ao EVO).
  if (settings.syncAttendanceToEvo) {
    await getEvoClient().addFitcoins(booking.member.evoMemberId, settings.pointsPerClass);
  }

  const presencas = await prisma.booking.count({ where: { memberId: booking.member.id, status: "PRESENTE" } });
  let marco: number | null = null;
  if (MILESTONES.includes(presencas)) {
    const jaPremiado = await prisma.milestoneAward.findUnique({
      where: { memberId_milestone: { memberId: booking.member.id, milestone: presencas } },
    });
    if (!jaPremiado) {
      await prisma.milestoneAward.create({ data: { memberId: booking.member.id, milestone: presencas } });
      marco = presencas;

      const { subject, bodyHtml } = await renderTemplate(booking.member.unitId, "MARCO_AULAS", {
        nome: booking.member.name,
        marco: presencas,
      });
      await getMailer().send({ to: { email: booking.member.email, name: booking.member.name }, subject, bodyHtml, template: "MARCO_AULAS" });
    }
  }

  return { marco };
}
