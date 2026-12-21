import type { Modality, SpotStatus } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { addSpDays, parseSpDateAndTime, toSpDateString, toSpTimeString } from "../../lib/datetime.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";
import { faseAtual, getFasesConfig } from "../checkout/pricing-phase.service.js";

export interface AgendaItemDTO {
  sessionId: string;
  modalidade: string;
  atividade: string;
  professor: string;
  data: string;
  horaInicio: string;
  horaFim: string;
  capacidade: number;
  ocupadas: number;
  status: "ABERTA" | "LOTADA" | "FINALIZADA" | "CANCELADA";
  sala?: string;
  tema?: string;
  playlistUrl?: string;
}

/**
 * Diz se a unidade já tem ALGUMA aula cadastrada (em qualquer dia) —
 * distingue "não tem aula hoje, mas tem outros dias" de "a grade ainda nem
 * foi configurada" (EVO-CLIENTE.md, item 1: a grade real do EVO ainda é só
 * de teste, então o estado vazio precisa deixar isso claro em vez de sugerir
 * "tente outro dia", que seria enganoso se não existir nenhuma aula ainda).
 */
async function existeAlgumaAulaCadastrada(unitId: string): Promise<boolean> {
  const count = await prisma.classSession.count({ where: { unitId } });
  return count > 0;
}

export interface AgendaDoAlunoResult {
  itens: AgendaItemDTO[];
  temAgendaCadastrada: boolean;
  /** PLANOS.md item 2: antes da inauguração, mostra esse estado em vez de "sem aula"/"grade vazia". */
  preLancamento: boolean;
  inauguracaoEm: string;
}

/**
 * MELHORIAS.md Fase 1: junta `listarAgenda` com a checagem de "a unidade
 * já tem alguma aula cadastrada" (pra tela distinguir "sem aula hoje" de
 * "grade ainda não existe") — antes essa decisão (OR entre as duas
 * chamadas) morava na rota, não no serviço.
 */
export async function listarAgendaDoAluno(unitId: string, data: string, modalidade?: Modality): Promise<AgendaDoAlunoResult> {
  const itens = await listarAgenda(unitId, data, modalidade);
  const temAgendaCadastrada = itens.length > 0 || (await existeAlgumaAulaCadastrada(unitId));
  const config = await getFasesConfig(unitId);
  return {
    itens,
    temAgendaCadastrada,
    preLancamento: itens.length === 0 && faseAtual(config) === "PRE_VENDA",
    inauguracaoEm: toSpDateString(config.inauguracaoEm),
  };
}

function computeStatus(session: { status: string; startsAt: Date; endsAt: Date; capacity: number }, ocupadas: number): AgendaItemDTO["status"] {
  if (session.status === "CANCELADA") return "CANCELADA";
  if (ocupadas >= session.capacity) return "LOTADA";
  if (session.status === "FINALIZADA" || session.endsAt.getTime() < Date.now()) return "FINALIZADA";
  return "ABERTA";
}

/**
 * OPCAO-B.md, item 3: a agenda e o mapa da sala NUNCA chamam o EVO — a
 * grade já foi copiada pro nosso banco (ver `agenda-sync.service.ts`), e a
 * ocupação vem sempre das nossas próprias `Booking`s (que já são a fonte
 * de verdade, já que toda reserva/cancelamento passa por nós primeiro).
 */
export async function listarAgenda(unitId: string, data: string, modalidade?: Modality): Promise<AgendaItemDTO[]> {
  const inicio = parseSpDateAndTime(data, "00:00");
  const fim = addSpDays(inicio, 1);

  const sessions = await prisma.classSession.findMany({
    where: {
      unitId,
      startsAt: { gte: inicio, lt: fim },
      ...(modalidade ? { activity: { modality: modalidade } } : {}),
    },
    include: {
      activity: true,
      teacher: true,
      _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } },
    },
    orderBy: { startsAt: "asc" },
  });

  return sessions.map((session) => {
    const ocupadas = session._count.bookings;
    return {
      sessionId: session.id,
      modalidade: session.activity.modality,
      atividade: session.activity.name,
      professor: session.teacher.name,
      data: toSpDateString(session.startsAt),
      horaInicio: toSpTimeString(session.startsAt),
      horaFim: toSpTimeString(session.endsAt),
      capacidade: session.capacity,
      ocupadas,
      status: computeStatus(session, ocupadas),
      sala: session.room ?? undefined,
      tema: session.theme ?? undefined,
      playlistUrl: session.playlistUrl ?? undefined,
    };
  });
}

/**
 * PLANOS.md item 0: a tela de detalhe da aula buscava os próprios dados
 * (atividade, horário, professor) da query string do link que a trouxe até
 * aqui — um link direto, favorito ou atualização de página (sem o
 * navegador ter guardado os parâmetros) mostrava "null" em tudo. Agora a
 * tela busca a própria aula pelo id, sempre, sem depender de nada que
 * veio de fora.
 */
export async function obterSessaoDaAgenda(unitId: string, sessionId: string): Promise<AgendaItemDTO | null> {
  const session = await prisma.classSession.findFirst({
    where: { id: sessionId, unitId },
    include: {
      activity: true,
      teacher: true,
      _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } },
    },
  });
  if (!session) return null;

  const ocupadas = session._count.bookings;
  return {
    sessionId: session.id,
    modalidade: session.activity.modality,
    atividade: session.activity.name,
    professor: session.teacher.name,
    data: toSpDateString(session.startsAt),
    horaInicio: toSpTimeString(session.startsAt),
    horaFim: toSpTimeString(session.endsAt),
    capacidade: session.capacity,
    ocupadas,
    status: computeStatus(session, ocupadas),
    sala: session.room ?? undefined,
    tema: session.theme ?? undefined,
    playlistUrl: session.playlistUrl ?? undefined,
  };
}

export interface RoomSpotDTO {
  number: number;
  row: number;
  col: number;
  status: SpotStatus;
  minha: boolean;
  favorita: boolean;
  isProfessorSpot: boolean;
}

export interface MapaSalaDTO {
  sessionId: string;
  capacidade: number;
  ocupadas: number;
  spots: RoomSpotDTO[];
}

export async function getMapaSala(sessionId: string, memberId: string): Promise<MapaSalaDTO> {
  const session = await prisma.classSession.findUnique({ where: { id: sessionId }, include: { activity: true } });
  if (!session) throw AppError.naoEncontrado("Aula não encontrada.");
  if (session.activity.modality !== "BIKE") throw AppError.regraNegocio("Essa aula não usa mapa da sala.");

  const [bookings, roomSpots, favoriteSpotNumber] = await Promise.all([
    prisma.booking.findMany({ where: { sessionId, status: { in: ACTIVE_BOOKING_STATUSES }, spotNumber: { not: null } } }),
    prisma.roomSpot.findMany({ where: { unitId: session.unitId, visible: true }, orderBy: { number: "asc" } }),
    computeFavoriteSpot(memberId),
  ]);

  const bookingBySpot = new Map(bookings.map((b) => [b.spotNumber, b]));
  const minhaReserva = bookings.find((b) => b.memberId === memberId);

  const spots: RoomSpotDTO[] = roomSpots.map((spot) => {
    const booking = bookingBySpot.get(spot.number);
    const status: SpotStatus = spot.isProfessorSpot
      ? "PROFESSOR"
      : spot.inMaintenance
        ? "MANUTENCAO"
        : booking
          ? "OCUPADA"
          : "LIVRE";
    return {
      number: spot.number,
      row: spot.row,
      col: spot.col,
      status,
      minha: minhaReserva?.spotNumber === spot.number,
      favorita: favoriteSpotNumber === spot.number,
      isProfessorSpot: spot.isProfessorSpot,
    };
  });

  return { sessionId, capacidade: session.capacity, ocupadas: bookings.length, spots };
}

/** Bike mais usada pelo aluno no histórico (section 6.1.4 do CLAUDE.md). */
export async function computeFavoriteSpot(memberId: string): Promise<number | null> {
  const grouped = await prisma.booking.groupBy({
    by: ["spotNumber"],
    where: { memberId, spotNumber: { not: null }, status: { in: ["PRESENTE", "RESERVADA", "FALTA"] } },
    _count: { spotNumber: true },
    orderBy: { _count: { spotNumber: "desc" } },
    take: 1,
  });
  return grouped[0]?.spotNumber ?? null;
}
