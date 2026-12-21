import type { EmailTemplate } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { addSpDays, formatSp, parseSpDateAndTime, toSpDateString, toSpTimeString } from "../../lib/datetime.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";

async function getSettings(unitId: string) {
  return prisma.settings.findUniqueOrThrow({ where: { unitId } });
}

/**
 * OPCAO-B.md item 4: não conferimos vaga no EVO antes de reservar — é o
 * próprio POST do EVO quem valida de verdade (alguém pode ter reservado a
 * mesma bike pelo app do EVO entre o aluno escolher e confirmar). Se o
 * EVO já devolveu um erro "de negócio" (bike ocupada, aula lotada, bike do
 * professor etc. — sempre um `AppError` nosso, inclusive em mock), deixa
 * passar como está, já é uma mensagem clara. Se for uma falha genérica da
 * chamada (`HttpEvoClient` envolve qualquer erro de rede/EVO fora do ar
 * num `AppError` só, sem diferenciar o motivo — TODO: refinar quando
 * soubermos o formato real do erro do EVO), damos uma mensagem honesta que
 * cobre os dois motivos mais provaveis, em vez de adivinhar errado.
 */
function traduzirErroDoEvo(err: unknown): never {
  if (err instanceof AppError) throw err;
  throw AppError.regraNegocio(
    "Não foi possível confirmar agora — essa bike pode ter acabado de ser ocupada, ou o EVO está temporariamente indisponível. Tente de novo ou escolha outra bike.",
  );
}

/**
 * Impede reservar a mesma aula duas vezes ou duas aulas que se sobrepõem no
 * horário (casos de borda do REVIEW.md) — ninguém consegue estar em duas
 * bikes ao mesmo tempo. Considera só reservas `RESERVADA` (uma aula já
 * encerrada/com falta não bloqueia um horário futuro).
 */
export async function assertSemConflitoDeHorario(memberId: string, session: { id: string; startsAt: Date; endsAt: Date }): Promise<void> {
  const conflito = await prisma.booking.findFirst({
    where: {
      memberId,
      status: "RESERVADA",
      session: { startsAt: { lt: session.endsAt }, endsAt: { gt: session.startsAt } },
    },
  });
  if (conflito) {
    throw AppError.conflito(
      conflito.sessionId === session.id ? "Você já tem uma reserva nessa aula." : "Você já tem uma reserva nesse mesmo horário.",
    );
  }
}

/** EVO-CLIENTE.md item 7: confirmação/cancelamento de reserva deve citar a bike. */
function bikeTexto(spotNumber: number | null | undefined): string {
  return spotNumber != null ? ` na bike ${String(spotNumber).padStart(2, "0")}` : "";
}

async function sendTransacional(
  memberOrGuest: { email: string; name: string; unitId: string },
  template: EmailTemplate,
  vars: Record<string, string | number>,
) {
  const { subject, bodyHtml } = await renderTemplate(memberOrGuest.unitId, template, { nome: memberOrGuest.name, ...vars });
  await getMailer().send({ to: { email: memberOrGuest.email, name: memberOrGuest.name }, subject, bodyHtml, template });
}

/**
 * OPCAO-B.md item 10: com 200 alunos, o e-mail de confirmação de reserva
 * sozinho estourava o plano gratuito do Resend — passa a ser **desligado
 * por padrão** (a confirmação já aparece na tela, com o botão "Adicionar
 * ao calendário"). Ao contrário dos toggles de `job-runner.ts` (que
 * default pra "ligado"), este é opt-in: só liga se a gestão marcar
 * explicitamente `true`. Cancelamento, lista de espera, confirmação de
 * compra, 2FA e marcos continuam sempre ligados (sem mudança).
 */
async function emailConfirmacaoReservaLigado(unitId: string): Promise<boolean> {
  const settings = await prisma.settings.findUnique({ where: { unitId } });
  try {
    const config = JSON.parse(settings?.automationsEnabled || "{}") as Record<string, boolean>;
    return config.CONFIRMACAO_RESERVA_EMAIL === true;
  } catch {
    return false;
  }
}

async function loadBookableSession(sessionId: string) {
  const session = await prisma.classSession.findUnique({ where: { id: sessionId }, include: { activity: true, teacher: true, unit: true } });
  if (!session) throw AppError.naoEncontrado("Aula não encontrada.");
  if (session.status !== "AGENDADA") throw AppError.regraNegocio("Essa aula não está mais disponível.");
  if (session.startsAt.getTime() < Date.now()) throw AppError.regraNegocio("Essa aula já começou.");
  return session;
}

async function pickMembershipForBooking(memberId: string, pacoteId?: string) {
  const now = new Date();
  if (pacoteId) {
    const mm = await prisma.memberMembership.findFirst({
      where: { id: pacoteId, memberId, active: true, endDate: { gte: now } },
      include: { product: true },
    });
    if (!mm) throw AppError.naoEncontrado("Pacote ou plano não encontrado.");
    if (mm.creditsRemaining !== null && mm.creditsRemaining <= 0) throw AppError.regraNegocio("Esse pacote não tem créditos suficientes.");
    return mm;
  }

  const plano = await prisma.memberMembership.findFirst({
    where: { memberId, active: true, endDate: { gte: now }, creditsRemaining: null },
    orderBy: { endDate: "asc" },
    include: { product: true },
  });
  if (plano) return plano;

  return prisma.memberMembership.findFirst({
    where: { memberId, active: true, endDate: { gte: now }, creditsRemaining: { gt: 0 } },
    orderBy: { endDate: "asc" },
    include: { product: true },
  });
}

/**
 * PLANOS.md item 2: planos ilimitados (`creditRule: "UM_POR_DIA"`) permitem
 * no máximo 1 reserva por dia — checa pelo dia da AULA (não "hoje" na hora
 * do clique), porque "repetir reserva" cria reservas pra semanas futuras.
 */
async function assertLimiteUmPorDia(membershipId: string, session: { startsAt: Date }): Promise<void> {
  const diaDaAula = toSpDateString(session.startsAt);
  const inicioDoDia = parseSpDateAndTime(diaDaAula, "00:00");
  const fimDoDia = addSpDays(inicioDoDia, 1);

  const jaReservouNesseDia = await prisma.booking.findFirst({
    where: {
      usedMemberMembershipId: membershipId,
      status: { in: ACTIVE_BOOKING_STATUSES },
      session: { startsAt: { gte: inicioDoDia, lt: fimDoDia } },
    },
  });
  if (jaReservouNesseDia) {
    throw AppError.regraNegocio("Esse plano permite no máximo 1 reserva por dia — você já tem uma reserva nesse dia.");
  }
}

export async function criarReserva(
  memberId: string,
  input: { sessionId: string; spotNumber?: number; pacoteId?: string },
): Promise<{ bookingId: string }> {
  const session = await loadBookableSession(input.sessionId);
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });

  await assertSemConflitoDeHorario(memberId, session);

  const membership = await pickMembershipForBooking(memberId, input.pacoteId);
  if (!membership) {
    throw AppError.regraNegocio("Você não tem créditos disponíveis. Compre um pacote ou plano para reservar.");
  }
  if (membership.product.creditRule === "UM_POR_DIA") {
    await assertLimiteUmPorDia(membership.id, session);
  }

  const evoClient = getEvoClient();
  const date = toSpDateString(session.startsAt);
  // OPCAO-B.md item 4: confirma a vaga no EVO ANTES de gravar — se a aula
  // encheu ou a vaga não existe mais do lado do EVO, isto lança e nada é
  // criado localmente. Não consultamos disponibilidade antes: o próprio
  // POST é quem valida.
  let result;
  try {
    result = await evoClient.book(session.evoConfigurationId, date, input.spotNumber, member.evoMemberId);
  } catch (err) {
    traduzirErroDoEvo(err);
  }

  // Em mock, `result.idBooking` já É o id da linha local (o MockEvoClient
  // cria a reserva direto no nosso banco). Em live, é o id da reserva NO
  // EVO — a linha local ainda não existe, criamos agora, guardando o id do
  // EVO à parte (`evoBookingId`) para cancelamento/presença mais tarde.
  const bookingExistente = await prisma.booking.findUnique({ where: { id: result.idBooking } });
  const bookingId = bookingExistente
    ? bookingExistente.id
    : (
        await prisma.booking.create({
          data: {
            sessionId: session.id,
            memberId,
            spotNumber: input.spotNumber,
            status: "RESERVADA",
            source: "NORMAL",
            evoBookingId: result.idBooking,
          },
        })
      ).id;

  await prisma.booking.update({ where: { id: bookingId }, data: { usedMemberMembershipId: membership.id } });
  if (membership.creditsRemaining !== null) {
    // SEGURANCA.md item A10: entre o `pickMembershipForBooking` (SELECT) e
    // aqui existe uma janela real (inclusive uma chamada ao EVO no meio) —
    // duas reservas concorrentes podiam ler "1 crédito disponível" cada uma
    // e as duas decrementarem, deixando `creditsRemaining` negativo (aluno
    // usa mais aulas do que pagou). O `updateMany` com `creditsRemaining:
    // { gt: 0 }` na condição faz o banco decidir atomicamente quem ganha a
    // corrida pelo último crédito — só uma das duas afeta uma linha.
    const consumoDoCredito = await prisma.memberMembership.updateMany({
      where: { id: membership.id, creditsRemaining: { gt: 0 } },
      data: { creditsRemaining: { decrement: 1 } },
    });
    if (consumoDoCredito.count === 0) {
      // Perdeu a corrida: desfaz a reserva que a gente já tinha criado
      // (local e no EVO) e avisa com uma mensagem clara, em vez de deixar
      // uma reserva "fantasma" sem crédito nenhum por trás dela.
      await prisma.booking.update({ where: { id: bookingId }, data: { status: "CANCELADA", cancelReason: "corrida pelo último crédito" } });
      try {
        await evoClient.cancelBooking(result.idBooking, member.evoMemberId);
      } catch {
        // Mesmo se o cancelamento no EVO falhar, a reserva local já ficou
        // CANCELADA — melhor isso do que travar o aluno com um erro e uma
        // reserva ainda "RESERVADA" sem crédito.
      }
      throw AppError.regraNegocio(
        "Você não tem mais créditos disponíveis nesse pacote — outra reserva sua usou o último crédito ao mesmo tempo. Essa reserva foi desfeita.",
      );
    }
  }

  if (await emailConfirmacaoReservaLigado(session.unitId)) {
    await sendTransacional({ email: member.email, name: member.name, unitId: session.unitId }, "CONFIRMACAO_RESERVA", {
      aula: session.activity.name,
      data: formatSp(session.startsAt, "dd/MM/yyyy"),
      hora: toSpTimeString(session.startsAt),
      bikeTexto: bikeTexto(input.spotNumber),
    });
  }

  return { bookingId };
}

export async function cancelarReserva(
  memberId: string,
  bookingId: string,
  motivo?: string,
): Promise<{ creditoDevolvido: boolean; dentroDoPrazo: boolean }> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { session: { include: { activity: true } }, usedMemberMembership: true },
  });
  if (!booking || booking.memberId !== memberId) throw AppError.naoEncontrado("Reserva não encontrada.");
  if (booking.status !== "RESERVADA") throw AppError.regraNegocio("Essa reserva não pode mais ser cancelada.");

  const settings = await getSettings(booking.session.unitId);
  const hoursUntil = (booking.session.startsAt.getTime() - Date.now()) / 3_600_000;
  const dentroDoPrazo = hoursUntil >= settings.cancellationHours;

  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  // Em live, o EVO conhece a reserva pelo `evoBookingId` dele, não pelo
  // nosso id local (que só existe no nosso banco). Se o EVO falhar (fora
  // do ar, etc.), não cancela local — senão o nosso banco e o EVO ficam
  // desincronizados (reserva "cancelada" aqui, mas ainda ativa lá).
  try {
    await getEvoClient().cancelBooking(booking.evoBookingId ?? bookingId, member.evoMemberId);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw AppError.regraNegocio("Não foi possível cancelar agora — o EVO está temporariamente indisponível. Tente de novo em alguns minutos.");
  }
  // Em mock, `MockEvoClient.cancelBooking` já marca CANCELADA direto no
  // banco (é a mesma "fonte de verdade"); em live, o EVO real não grava
  // nada no nosso banco — fica por nossa conta, sempre, pra não depender
  // de qual EvoClient está ativo.
  await prisma.booking.update({ where: { id: bookingId }, data: { status: "CANCELADA", cancelledAt: new Date(), cancelReason: motivo } });

  let creditoDevolvido = false;
  if (dentroDoPrazo && booking.usedMemberMembershipId && booking.usedMemberMembership?.creditsRemaining !== null) {
    await prisma.memberMembership.update({ where: { id: booking.usedMemberMembershipId }, data: { creditsRemaining: { increment: 1 } } });
    creditoDevolvido = true;
  }

  await sendTransacional({ email: member.email, name: member.name, unitId: booking.session.unitId }, "CANCELAMENTO_RESERVA", {
    aula: booking.session.activity.name,
    data: formatSp(booking.session.startsAt, "dd/MM/yyyy"),
    hora: toSpTimeString(booking.session.startsAt),
    bikeTexto: bikeTexto(booking.spotNumber),
  });

  await promoverListaEspera(booking.sessionId);

  return { creditoDevolvido, dentroDoPrazo };
}

/** Convoca o primeiro da lista de espera quando abre uma vaga. */
export async function promoverListaEspera(sessionId: string): Promise<void> {
  const settings = await getSettings((await prisma.classSession.findUniqueOrThrow({ where: { id: sessionId } })).unitId);
  const next = await prisma.waitlistEntry.findFirst({
    where: { sessionId, status: "AGUARDANDO" },
    orderBy: { position: "asc" },
    include: { member: true, session: { include: { activity: true } } },
  });
  if (!next) return;

  const respondsBy = new Date(Date.now() + settings.waitlistConfirmMinutes * 60_000);
  await prisma.waitlistEntry.update({ where: { id: next.id }, data: { status: "CONVOCADO", notifiedAt: new Date(), respondsBy } });

  await sendTransacional({ email: next.member.email, name: next.member.name, unitId: next.session.unitId }, "VAGA_LISTA_ESPERA", {
    aula: next.session.activity.name,
    data: formatSp(next.session.startsAt, "dd/MM/yyyy"),
    hora: toSpTimeString(next.session.startsAt),
    minutos: settings.waitlistConfirmMinutes,
  });
  // Push no app do EVO espelha lembrete e lista de espera (seção 6.4.10 do CLAUDE.md) — o lembrete
  // já chamava `sendPush`, a promoção da lista de espera não chamava.
  await getEvoClient().sendPush(
    next.member.evoMemberId,
    `Abriu vaga na aula de ${next.session.activity.name}! Você tem ${settings.waitlistConfirmMinutes} minutos para confirmar.`,
  );
}

export async function entrarListaEspera(memberId: string, sessionId: string): Promise<{ posicao: number }> {
  const session = await prisma.classSession.findUnique({ where: { id: sessionId } });
  if (!session) throw AppError.naoEncontrado("Aula não encontrada.");

  const existing = await prisma.waitlistEntry.findUnique({ where: { sessionId_memberId: { sessionId, memberId } } });
  if (existing && existing.status !== "EXPIRADO" && existing.status !== "CANCELADO") {
    throw AppError.conflito("Você já está na lista de espera dessa aula.");
  }

  const occupied = await prisma.booking.count({ where: { sessionId, status: { in: ACTIVE_BOOKING_STATUSES } } });
  if (occupied < session.capacity) throw AppError.regraNegocio("Essa aula ainda tem vaga — reserve direto.");

  const last = await prisma.waitlistEntry.findFirst({ where: { sessionId }, orderBy: { position: "desc" } });
  const position = (last?.position ?? 0) + 1;

  if (existing) {
    await prisma.waitlistEntry.update({ where: { id: existing.id }, data: { status: "AGUARDANDO", position, notifiedAt: null, respondsBy: null } });
  } else {
    await prisma.waitlistEntry.create({ data: { sessionId, memberId, position } });
  }

  return { posicao: position };
}

export async function confirmarVagaListaEspera(memberId: string, waitlistEntryId: string): Promise<{ bookingId: string }> {
  const entry = await prisma.waitlistEntry.findUnique({ where: { id: waitlistEntryId } });
  if (!entry || entry.memberId !== memberId) throw AppError.naoEncontrado("Convocação não encontrada.");
  if (entry.status !== "CONVOCADO") throw AppError.regraNegocio("Essa convocação não está mais disponível.");
  if (!entry.respondsBy || entry.respondsBy < new Date()) throw AppError.regraNegocio("O tempo para confirmar essa vaga esgotou.");

  const result = await criarReserva(memberId, { sessionId: entry.sessionId });
  await prisma.waitlistEntry.update({ where: { id: waitlistEntryId }, data: { status: "CONFIRMADO" } });
  return result;
}

export interface RepetirReservaResultado {
  semana: number;
  status: "RESERVADA" | "LOTADA" | "SEM_CREDITO" | "NAO_ENCONTRADA";
  sessionId?: string;
  bookingId?: string;
}

export async function repetirReserva(
  memberId: string,
  input: { sessionId: string; spotNumber?: number; semanas: number; pacoteId?: string },
): Promise<RepetirReservaResultado[]> {
  const base = await prisma.classSession.findUnique({ where: { id: input.sessionId }, include: { activity: true } });
  if (!base) throw AppError.naoEncontrado("Aula não encontrada.");

  const resultados: RepetirReservaResultado[] = [];
  for (let semana = 1; semana <= input.semanas; semana++) {
    const futureStart = addSpDays(base.startsAt, 7 * semana);
    const futureSession = await prisma.classSession.findFirst({
      where: { unitId: base.unitId, activityId: base.activityId, teacherId: base.teacherId, startsAt: futureStart, status: "AGENDADA" },
    });

    if (!futureSession) {
      resultados.push({ semana, status: "NAO_ENCONTRADA" });
      continue;
    }

    try {
      const { bookingId } = await criarReserva(memberId, {
        sessionId: futureSession.id,
        spotNumber: input.spotNumber,
        pacoteId: input.pacoteId,
      });
      resultados.push({ semana, status: "RESERVADA", sessionId: futureSession.id, bookingId });
    } catch (err) {
      const status = err instanceof AppError && err.code === "REGRA_NEGOCIO" && err.message.includes("crédito") ? "SEM_CREDITO" : "LOTADA";
      resultados.push({ semana, status, sessionId: futureSession.id });
    }
  }
  return resultados;
}

export async function trazerAmigo(
  memberId: string,
  input: { sessionId: string; nomeConvidado: string; emailConvidado: string; telefoneConvidado: string; spotNumber?: number },
): Promise<{ bookingId: string }> {
  const session = await loadBookableSession(input.sessionId);
  const host = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });

  const occupied = await prisma.booking.count({ where: { sessionId: session.id, status: { in: ACTIVE_BOOKING_STATUSES } } });
  if (occupied >= session.capacity) throw AppError.regraNegocio("Essa aula está lotada.");

  if (input.spotNumber) {
    const spot = await prisma.roomSpot.findUnique({ where: { unitId_number: { unitId: session.unitId, number: input.spotNumber } } });
    if (spot?.inMaintenance) throw AppError.regraNegocio("Essa bike está em manutenção.");
    const taken = await prisma.booking.findFirst({
      where: { sessionId: session.id, spotNumber: input.spotNumber, status: { in: ACTIVE_BOOKING_STATUSES } },
    });
    if (taken) throw AppError.conflito("Essa bike já está reservada para esta aula.");
  }

  await getEvoClient().createProspect({ name: input.nomeConvidado, email: input.emailConvidado, phone: input.telefoneConvidado, origin: "TRAZER_AMIGO" });

  const booking = await prisma.booking.create({
    data: {
      sessionId: session.id,
      hostMemberId: host.id,
      guestName: input.nomeConvidado,
      guestEmail: input.emailConvidado,
      guestPhone: input.telefoneConvidado,
      spotNumber: input.spotNumber,
      status: "RESERVADA",
      source: "AMIGO",
    },
  });

  await sendTransacional({ email: input.emailConvidado, name: input.nomeConvidado, unitId: session.unitId }, "CONFIRMACAO_RESERVA", {
    aula: session.activity.name,
    data: formatSp(session.startsAt, "dd/MM/yyyy"),
    hora: toSpTimeString(session.startsAt),
    bikeTexto: bikeTexto(input.spotNumber),
  });

  return { bookingId: booking.id };
}
