import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { mockEvoClient } from "../../evo/mock-evo-client.js";
import {
  createBasicFixtures,
  createTestProduct,
  createTestRoomSpot,
  createTestSession,
  createTestUnit,
  createWeeklySessions,
  giveMembership,
} from "../../test/fixtures.js";
import {
  cancelarReserva,
  confirmarVagaListaEspera,
  criarReserva,
  entrarListaEspera,
  repetirReserva,
  trazerAmigo,
} from "./booking.service.js";
import { getMapaSala, listarAgenda, listarAgendaDoAluno } from "./agenda.service.js";
import { toSpDateString } from "../../lib/datetime.js";

describe("criarReserva", () => {
  it("recusa reserva sem crédito disponível", async () => {
    const { member1, session } = await createBasicFixtures();
    await expect(criarReserva(member1.id, { sessionId: session.id })).rejects.toThrow(/crédito/);
  });

  it("reserva com crédito, desconta 1 e vincula o pacote usado", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    const membership = await giveMembership(member1.id, unit.id, { credits: 3 });

    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("RESERVADA");
    expect(booking.usedMemberMembershipId).toBe(membership.id);

    const updated = await prisma.memberMembership.findUniqueOrThrow({ where: { id: membership.id } });
    expect(updated.creditsRemaining).toBe(2);
  });

  it("o e-mail de confirmação cita o número da bike, quando ligado (EVO-CLIENTE.md item 7)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    // OPCAO-B.md item 10: a confirmação por e-mail é desligada por padrão
    // — liga só pra este teste, que testa o conteúdo do e-mail em si.
    await prisma.settings.update({ where: { unitId: unit.id }, data: { automationsEnabled: JSON.stringify({ CONFIRMACAO_RESERVA_EMAIL: true }) } });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 7 });

    const email = await prisma.emailMessage.findFirstOrThrow({ where: { toEmail: member1.email, template: "CONFIRMACAO_RESERVA" } });
    expect(email.bodyHtml).toContain("bike 07");
  });

  it("não envia e-mail de confirmação de reserva por padrão (OPCAO-B.md item 10 — fica só na tela)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "CONFIRMACAO_RESERVA" } });
    expect(email).toBeNull();
  });

  it("recusa reservar a mesma aula duas vezes", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    await expect(criarReserva(member1.id, { sessionId: session.id, spotNumber: 2 })).rejects.toThrow(/já tem uma reserva/);
  });

  it("recusa reservar duas aulas que se sobrepõem no horário", async () => {
    const { unit, activity, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    // Mesmo dia/horário do fixture (daysFromToday: 1, hour: 10 por padrão), aula diferente.
    const outraSessao = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 2 });
    await expect(criarReserva(member1.id, { sessionId: outraSessao.id, spotNumber: 1 })).rejects.toThrow(/já tem uma reserva/);
  });

  it("cria a reserva local quando o EvoClient devolve um id que ainda não existe aqui (caminho do EVO_MODE=live)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });

    // Simula o que o HttpEvoClient faria em live: devolve o id da reserva
    // NO EVO, que não bate com nenhuma linha local (diferente do mock, que
    // já cria a linha local e devolve o próprio id dela).
    vi.spyOn(mockEvoClient, "book").mockResolvedValueOnce({ idBooking: "evo-id-fake-123" });

    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    expect(bookingId).not.toBe("evo-id-fake-123");
    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.evoBookingId).toBe("evo-id-fake-123");
    expect(booking.status).toBe("RESERVADA");
    expect(booking.memberId).toBe(member1.id);
  });

  it("não consulta disponibilidade antes de reservar — o próprio POST ao EVO valida (OPCAO-B.md item 4)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });

    const spy = vi.spyOn(mockEvoClient, "listUnavailableSpots");
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it("mensagem clara quando o EVO recusa por regra de negócio (ex.: bike já ocupada por outra pessoa)", async () => {
    const { unit, member1, member2, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await giveMembership(member2.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    await expect(criarReserva(member2.id, { sessionId: session.id, spotNumber: 1 })).rejects.toThrow(/já está reservada/);
  });

  it("mensagem amigável (não a mensagem crua do EVO) quando a chamada ao EVO falha por outro motivo (ex.: EVO fora do ar)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });

    vi.spyOn(mockEvoClient, "book").mockRejectedValueOnce(new Error("fetch failed: ECONNREFUSED"));
    await expect(criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 })).rejects.toThrow(/temporariamente indisponível/);

    // Nada foi criado localmente quando o EVO falhou.
    const bookings = await prisma.booking.count({ where: { memberId: member1.id, sessionId: session.id } });
    expect(bookings).toBe(0);
  });

  it("duas reservas concorrentes com 1 crédito só não deixam o saldo ficar negativo (SEGURANCA.md item A10)", async () => {
    const { unit, activity, teacher, member1 } = await createBasicFixtures();
    const sessaoA = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, hour: 8 });
    const sessaoB = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, hour: 14 });
    // createBasicFixtures() já cria as bikes 1 e 2 desta unidade.
    const membership = await giveMembership(member1.id, unit.id, { credits: 1 });

    const resultados = await Promise.allSettled([
      criarReserva(member1.id, { sessionId: sessaoA.id, spotNumber: 1 }),
      criarReserva(member1.id, { sessionId: sessaoB.id, spotNumber: 2 }),
    ]);

    const sucesso = resultados.filter((r) => r.status === "fulfilled");
    expect(sucesso.length).toBe(1);

    const atualizada = await prisma.memberMembership.findUniqueOrThrow({ where: { id: membership.id } });
    expect(atualizada.creditsRemaining).toBe(0);

    const reservasAtivas = await prisma.booking.count({ where: { memberId: member1.id, status: "RESERVADA" } });
    expect(reservasAtivas).toBe(1);
  });
});

describe("plano ilimitado: no máximo 1 reserva por dia (PLANOS.md item 2)", () => {
  async function criarMembroComPlanoIlimitado(unitId: string, memberId: string) {
    const produto = await createTestProduct(unitId, { credits: null, creditRule: "UM_POR_DIA" });
    return prisma.memberMembership.create({
      data: {
        memberId,
        productId: produto.id,
        startDate: new Date(),
        endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        creditsRemaining: null,
        active: true,
      },
    });
  }

  it("recusa a segunda reserva no mesmo dia, mesmo em aula diferente", async () => {
    const { unit, activity, teacher, member1 } = await createBasicFixtures();
    await criarMembroComPlanoIlimitado(unit.id, member1.id);

    const manha = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 5, hour: 7 });
    const noite = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 5, hour: 19 });

    await criarReserva(member1.id, { sessionId: manha.id, spotNumber: 1 });
    await expect(criarReserva(member1.id, { sessionId: noite.id, spotNumber: 2 })).rejects.toThrow(/no máximo 1 reserva por dia/);
  });

  it("permite reservar em dias diferentes", async () => {
    const { unit, activity, teacher, member1 } = await createBasicFixtures();
    await criarMembroComPlanoIlimitado(unit.id, member1.id);

    const hoje = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 5, daysFromToday: 1 });
    const amanha = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 5, daysFromToday: 2 });

    await criarReserva(member1.id, { sessionId: hoje.id, spotNumber: 1 });
    await expect(criarReserva(member1.id, { sessionId: amanha.id, spotNumber: 2 })).resolves.toHaveProperty("bookingId");
  });
});

describe("cancelarReserva", () => {
  it("devolve o crédito quando cancelado dentro do prazo", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    const membership = await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const result = await cancelarReserva(member1.id, bookingId);
    expect(result.dentroDoPrazo).toBe(true);
    expect(result.creditoDevolvido).toBe(true);

    const updated = await prisma.memberMembership.findUniqueOrThrow({ where: { id: membership.id } });
    expect(updated.creditsRemaining).toBe(3);

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("CANCELADA");

    const email = await prisma.emailMessage.findFirstOrThrow({ where: { toEmail: member1.email, template: "CANCELAMENTO_RESERVA" } });
    expect(email.bodyHtml).toContain("bike 01");
  });

  it("não cancela local quando o EVO falha (evita desincronizar) e devolve mensagem amigável", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    vi.spyOn(mockEvoClient, "cancelBooking").mockRejectedValueOnce(new Error("fetch failed: ECONNREFUSED"));
    await expect(cancelarReserva(member1.id, bookingId)).rejects.toThrow(/temporariamente indisponível/);

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("RESERVADA"); // continua reservada — não cancelou só do nosso lado
  });

  it("marca CANCELADA mesmo quando o EvoClient não altera o banco local (caminho do EVO_MODE=live)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    // Simula o HttpEvoClient: cancela de verdade no EVO, mas não toca no
    // nosso banco (diferente do mock, que já marca CANCELADA como efeito
    // colateral).
    vi.spyOn(mockEvoClient, "cancelBooking").mockResolvedValueOnce(undefined);

    const result = await cancelarReserva(member1.id, bookingId);
    expect(result.dentroDoPrazo).toBe(true);

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("CANCELADA");
    expect(booking.cancelledAt).toBeTruthy();
  });

  it("não devolve o crédito quando cancelado fora do prazo", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    // Simula a aula começando em 30 minutos (prazo padrão de cancelamento é 2h).
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date(Date.now() + 30 * 60_000) } });

    const result = await cancelarReserva(member1.id, bookingId);
    expect(result.dentroDoPrazo).toBe(false);
    expect(result.creditoDevolvido).toBe(false);
  });
});

describe("lista de espera", () => {
  it("entra na fila só quando a aula está lotada, e é promovida ao abrir vaga", async () => {
    const { unit, activity, teacher, member1, member2 } = await createBasicFixtures();
    await createTestRoomSpot(unit.id, 3);
    const session = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 1 });

    await giveMembership(member1.id, unit.id, { credits: 3 });
    await giveMembership(member2.id, unit.id, { credits: 3 });

    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const { posicao } = await entrarListaEspera(member2.id, session.id);
    expect(posicao).toBe(1);

    const booking1 = await prisma.booking.findFirstOrThrow({ where: { sessionId: session.id, memberId: member1.id } });
    await cancelarReserva(member1.id, booking1.id);

    const entry = await prisma.waitlistEntry.findUniqueOrThrow({ where: { sessionId_memberId: { sessionId: session.id, memberId: member2.id } } });
    expect(entry.status).toBe("CONVOCADO");

    const push = await prisma.pushLog.findFirst({ where: { memberId: member2.id } });
    expect(push).toBeTruthy();

    const { bookingId } = await confirmarVagaListaEspera(member2.id, entry.id);
    const booking2 = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking2.memberId).toBe(member2.id);
    expect(booking2.status).toBe("RESERVADA");
  });
});

describe("repetirReserva", () => {
  it("reserva nas próximas semanas, pulando a lotada", async () => {
    const { unit, activity, teacher, member1, member2 } = await createBasicFixtures();
    const [base, semana1, semana2, semana3] = await createWeeklySessions({
      unitId: unit.id,
      activityId: activity.id,
      teacherId: teacher.id,
      weeks: 4,
      startDaysFromToday: 7,
      capacity: 1,
    });

    await giveMembership(member1.id, unit.id, { credits: 5 });
    await giveMembership(member2.id, unit.id, { credits: 5 });
    await criarReserva(member2.id, { sessionId: semana2.id }); // lota a 2a semana

    const resultados = await repetirReserva(member1.id, { sessionId: base.id, semanas: 3 });

    expect(resultados.map((r) => r.status)).toEqual(["RESERVADA", "LOTADA", "RESERVADA"]);
    expect(resultados[0].sessionId).toBe(semana1.id);
    expect(resultados[2].sessionId).toBe(semana3.id);
  });
});

describe("trazerAmigo", () => {
  it("cria reserva de convidado sem consumir crédito do anfitrião", async () => {
    const { member1, session } = await createBasicFixtures();

    const { bookingId } = await trazerAmigo(member1.id, {
      sessionId: session.id,
      nomeConvidado: "Convidado Teste",
      emailConvidado: "convidado@example.com",
      telefoneConvidado: "11999990000",
      spotNumber: 2,
    });

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.hostMemberId).toBe(member1.id);
    expect(booking.guestName).toBe("Convidado Teste");
    expect(booking.source).toBe("AMIGO");
  });
});

describe("agenda e mapa da sala", () => {
  it("lista a agenda do dia e mostra o mapa da sala com a bike reservada", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 3 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const data = toSpDateString(session.startsAt);
    const itens = await listarAgenda(unit.id, data);
    expect(itens.some((i) => i.sessionId === session.id && i.ocupadas === 1)).toBe(true);

    const mapa = await getMapaSala(session.id, member1.id);
    const spot1 = mapa.spots.find((s) => s.number === 1);
    expect(spot1?.status).toBe("OCUPADA");
    expect(spot1?.minha).toBe(true);
  });

  it("diz se a unidade já tem alguma aula cadastrada, pro estado vazio distinguir 'sem aula hoje' de 'grade ainda não existe' (EVO-CLIENTE.md item 1)", async () => {
    const unitSemGrade = await createTestUnit();
    const hoje = toSpDateString(new Date());
    expect((await listarAgendaDoAluno(unitSemGrade.id, hoje)).temAgendaCadastrada).toBe(false);

    // Dia sem nenhuma aula, mas a grade da unidade já existe (outros dias têm aula).
    const { unit, session } = await createBasicFixtures();
    const diaSemAula = toSpDateString(new Date(session.startsAt.getTime() + 30 * 24 * 60 * 60_000));
    expect((await listarAgendaDoAluno(unit.id, diaSemAula)).temAgendaCadastrada).toBe(true);
  });

  it("antes da inauguração, mostra o estado de pré-lançamento em vez de 'sem aula' (PLANOS.md item 2)", async () => {
    const unit = await createTestUnit();
    const hoje = toSpDateString(new Date());

    // Padrão (inauguração 06/03/2027, bem no futuro em relação a "hoje" no teste).
    const antes = await listarAgendaDoAluno(unit.id, hoje);
    expect(antes.preLancamento).toBe(true);
    expect(antes.inauguracaoEm).toBe("2027-03-06");

    // Gestão edita a data da inauguração pra uma data já passada.
    await prisma.settings.update({ where: { unitId: unit.id }, data: { inauguracaoEm: new Date("2020-01-01") } });
    const depois = await listarAgendaDoAluno(unit.id, hoje);
    expect(depois.preLancamento).toBe(false);
  });

  it("mostra a bike do professor e esconde vagas marcadas como não visíveis (EVO-CLIENTE.md item 3)", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    const professorNumero = Math.floor(Math.random() * 1_000_000) + 2_000_000;
    const ocultaNumero = professorNumero + 1;
    await prisma.roomSpot.create({ data: { unitId: unit.id, number: professorNumero, row: 0, col: 1, isProfessorSpot: true } });
    await prisma.roomSpot.create({ data: { unitId: unit.id, number: ocultaNumero, row: 3, col: 1, visible: false } });

    const mapa = await getMapaSala(session.id, member1.id);
    expect(mapa.spots.find((s) => s.number === professorNumero)?.status).toBe("PROFESSOR");
    expect(mapa.spots.find((s) => s.number === ocultaNumero)).toBeUndefined();
  });
});
