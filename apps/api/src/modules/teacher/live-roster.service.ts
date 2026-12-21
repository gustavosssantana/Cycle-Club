import { toSpDateString } from "../../lib/datetime.js";
import { prisma } from "../../lib/prisma.js";
import { assertTeacherOwnsSession } from "./classes.service.js";
import { ACTIVE_BOOKING_STATUSES as ACTIVE_STATUSES } from "../../lib/booking-status.js";

const MILESTONES = [10, 50, 100, 250, 500, 1000];

export interface AlunoDaAulaDTO {
  bookingId: string;
  memberId: string | null;
  nome: string;
  spotNumber: number | null;
  status: string;
  novato: boolean;
  aniversarioHoje: boolean;
  marcoHoje: number | null;
}

export async function listaAoVivo(staffId: string, sessionId: string): Promise<AlunoDaAulaDTO[]> {
  await assertTeacherOwnsSession(staffId, sessionId);

  const bookings = await prisma.booking.findMany({
    where: { sessionId, status: { in: ACTIVE_STATUSES } },
    include: { member: true },
    orderBy: { spotNumber: "asc" },
  });

  // Aniversario (so dia/mes) compara os componentes "de calendario" da
  // data de nascimento (sem hora) com o dia de hoje em SP — nao usa
  // conversao de fuso no nascimento, que nao tem hora de verdade.
  const [, hojeMes, hojeDia] = toSpDateString(new Date()).split("-");
  const resultado: AlunoDaAulaDTO[] = [];

  for (const b of bookings) {
    if (!b.member) {
      resultado.push({
        bookingId: b.id,
        memberId: null,
        nome: `${b.guestName ?? "Convidado"} (convidado)`,
        spotNumber: b.spotNumber,
        status: b.status,
        novato: true,
        aniversarioHoje: false,
        marcoHoje: null,
      });
      continue;
    }

    const [totalParticipacoes, presencas] = await Promise.all([
      prisma.booking.count({ where: { memberId: b.member.id, status: { in: ACTIVE_STATUSES } } }),
      prisma.booking.count({ where: { memberId: b.member.id, status: "PRESENTE" } }),
    ]);

    const mesNascimento = (b.member.birthDate.getMonth() + 1).toString().padStart(2, "0");
    const diaNascimento = b.member.birthDate.getDate().toString().padStart(2, "0");
    const aniversarioHoje = mesNascimento === hojeMes && diaNascimento === hojeDia;
    const proximoMarco = presencas + 1;

    resultado.push({
      bookingId: b.id,
      memberId: b.member.id,
      nome: b.member.name,
      spotNumber: b.spotNumber,
      status: b.status,
      novato: totalParticipacoes <= 3,
      aniversarioHoje,
      marcoHoje: MILESTONES.includes(proximoMarco) ? proximoMarco : null,
    });
  }

  return resultado;
}
