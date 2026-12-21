import { prisma } from "../../lib/prisma.js";
import { toSpDateString, toSpTimeString } from "../../lib/datetime.js";

export interface HistoricoItemDTO {
  bookingId: string;
  data: string;
  hora: string;
  atividade: string;
  modalidade: string;
  professor: string;
  status: string;
  avaliado: boolean;
  bike: number | null;
  // So preenchido para reservas futuras (status RESERVADA) — usado pela
  // tela pra mostrar a regra de cancelamento de forma contextual
  // (EVO-CLIENTE.md, item 5): "quantas horas faltam" comparado com
  // `cancellationHours` (devolvido junto, uma vez, em `ListarHistoricoResult`).
  horasAteAula: number | null;
}

export interface ListarHistoricoResult {
  itens: HistoricoItemDTO[];
  cancellationHours: number;
  pagina: number;
  temMais: boolean;
}

// MELHORIAS.md Fase 1: paginação — sem isso, o histórico de um aluno com
// anos de aula vinha inteiro numa resposta só, toda vez que a tela abria.
const ITENS_POR_PAGINA = 30;

export async function listarHistorico(memberId: string, pagina = 1): Promise<ListarHistoricoResult> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  const settings = await prisma.settings.findUniqueOrThrow({ where: { unitId: member.unitId } });

  const bookings = await prisma.booking.findMany({
    where: { memberId },
    include: { session: { include: { activity: true, teacher: true } }, rating: true },
    orderBy: { session: { startsAt: "desc" } },
    skip: (pagina - 1) * ITENS_POR_PAGINA,
    // Busca 1 item extra só pra saber se tem próxima página, sem contar tudo.
    take: ITENS_POR_PAGINA + 1,
  });
  const temMais = bookings.length > ITENS_POR_PAGINA;
  const itens = bookings.slice(0, ITENS_POR_PAGINA).map((b) => ({
    bookingId: b.id,
    data: toSpDateString(b.session.startsAt),
    hora: toSpTimeString(b.session.startsAt),
    atividade: b.session.activity.name,
    modalidade: b.session.activity.modality,
    professor: b.session.teacher.name,
    status: b.status,
    avaliado: Boolean(b.rating),
    bike: b.spotNumber,
    horasAteAula: b.status === "RESERVADA" ? (b.session.startsAt.getTime() - Date.now()) / 3_600_000 : null,
  }));

  return { itens, cancellationHours: settings.cancellationHours, pagina, temMais };
}
