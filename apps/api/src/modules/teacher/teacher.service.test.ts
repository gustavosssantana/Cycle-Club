import { describe, expect, it, vi } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { mockEvoClient } from "../../evo/mock-evo-client.js";
import { createBasicFixtures, createTestTeacher, giveMembership } from "../../test/fixtures.js";
import { criarReserva } from "../agenda/booking.service.js";
import { minhasTurmas, assertTeacherOwnsSession } from "./classes.service.js";
import { listaAoVivo } from "./live-roster.service.js";
import { marcarPresenca } from "./attendance.service.js";
import { pedirAjusteHorario } from "./schedule-adjustment.service.js";
import { pedirSubstituicao } from "./substitution.service.js";
import { atualizarTemaPlaylist, buscarTemaPlaylist } from "./theme.service.js";
import { meuDesempenho } from "./performance.service.js";

describe("minhasTurmas", () => {
  it("lista só as turmas do professor (e marca quando é substituição)", async () => {
    const { unit, teacher, session } = await createBasicFixtures();
    const outroProfessor = await createTestTeacher(unit.id);

    const turmas = await minhasTurmas(teacher.id);
    expect(turmas.some((t) => t.sessionId === session.id)).toBe(true);

    await prisma.classSession.update({ where: { id: session.id }, data: { substituteTeacherId: outroProfessor.id } });
    const turmasSubstituto = await minhasTurmas(outroProfessor.id);
    expect(turmasSubstituto.find((t) => t.sessionId === session.id)?.substituindo).toBe(true);
  });
});

describe("listaAoVivo", () => {
  it("marca novato e marco de hoje corretamente", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    // 9 presenças anteriores em outra aula -> hoje seria a 10a (marco).
    const outraSessao = await prisma.classSession.findFirstOrThrow({ where: { unitId: unit.id } });
    for (let i = 0; i < 9; i++) {
      await prisma.booking.create({ data: { sessionId: outraSessao.id, memberId: member1.id, status: "PRESENTE" } });
    }

    const alunos = await listaAoVivo(teacher.id, session.id);
    const aluno = alunos.find((a) => a.memberId === member1.id);
    expect(aluno?.marcoHoje).toBe(10);
    expect(aluno?.novato).toBe(false); // ja tem 9+1 participacoes
  });
});

describe("marcarPresenca", () => {
  it("dá pontos e registra o marco de 10 aulas, enviando e-mail (com sincronização de presença no EVO ligada)", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    // OPCAO-B.md item 7: fitcoins (EVO) só são somados quando essa opção
    // está ligada — desligada por padrão. Liga só para este teste.
    await prisma.settings.update({ where: { unitId: unit.id }, data: { syncAttendanceToEvo: true } });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    for (let i = 0; i < 9; i++) {
      await prisma.booking.create({ data: { sessionId: session.id, memberId: member1.id, status: "PRESENTE" } });
    }

    const resultado = await marcarPresenca(teacher.id, bookingId, "PRESENTE");
    expect(resultado.marco).toBe(10);

    const award = await prisma.milestoneAward.findUnique({ where: { memberId_milestone: { memberId: member1.id, milestone: 10 } } });
    expect(award).toBeTruthy();

    const fitcoins = await getEvoClient().getFitcoins(member1.evoMemberId);
    expect(fitcoins.balance).toBeGreaterThan(0);

    const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "MARCO_AULAS" } });
    expect(email).toBeTruthy();
  });

  it("com a sincronização de presença no EVO desligada (padrão), não chama o EVO mas ainda marca localmente e dá o marco", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    for (let i = 0; i < 9; i++) {
      await prisma.booking.create({ data: { sessionId: session.id, memberId: member1.id, status: "PRESENTE" } });
    }

    const spySetAttendance = vi.spyOn(mockEvoClient, "setAttendance");
    const spyAddFitcoins = vi.spyOn(mockEvoClient, "addFitcoins");

    const resultado = await marcarPresenca(teacher.id, bookingId, "PRESENTE");
    expect(resultado.marco).toBe(10);
    expect(spySetAttendance).not.toHaveBeenCalled();
    expect(spyAddFitcoins).not.toHaveBeenCalled();

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("PRESENTE");

    spySetAttendance.mockRestore();
    spyAddFitcoins.mockRestore();
  });

  it("grava o status mesmo quando o EvoClient não altera o banco local (caminho do EVO_MODE=live, com sincronização ligada)", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    await prisma.settings.update({ where: { unitId: unit.id }, data: { syncAttendanceToEvo: true } });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    // Simula o HttpEvoClient: registra a presença no EVO, mas não toca no
    // nosso banco (diferente do mock, que já marca o status como efeito
    // colateral).
    vi.spyOn(mockEvoClient, "setAttendance").mockResolvedValueOnce(undefined);

    await marcarPresenca(teacher.id, bookingId, "PRESENTE");

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("PRESENTE");
    expect(booking.attendanceSetAt).toBeTruthy();
  });

  it("professor não pode marcar presença de aula que não é sua", async () => {
    const { unit, session } = await createBasicFixtures();
    const outroProfessor = await createTestTeacher(unit.id);
    await expect(assertTeacherOwnsSession(outroProfessor.id, session.id)).rejects.toThrow();
  });

  it("falta (no-show) NÃO devolve o crédito — já foi consumido na reserva e só o cancelamento dentro do prazo devolve (PLANOS.md item 2)", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    const membership = await giveMembership(member1.id, unit.id, { credits: 3 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const consumido = await prisma.memberMembership.findUniqueOrThrow({ where: { id: membership.id } });
    expect(consumido.creditsRemaining).toBe(2);

    await marcarPresenca(teacher.id, bookingId, "FALTA");

    const booking = await prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(booking.status).toBe("FALTA");
    const depois = await prisma.memberMembership.findUniqueOrThrow({ where: { id: membership.id } });
    expect(depois.creditsRemaining).toBe(2); // continua consumido, não devolve
  });
});

describe("ajustes e substituições", () => {
  it("cria pedido de ajuste de horário pendente", async () => {
    const { teacher, session } = await createBasicFixtures();
    const pedido = await pedirAjusteHorario(teacher.id, { sessionId: session.id, motivo: "Conflito de agenda" });
    expect(pedido.status).toBe("PENDENTE");
  });

  it("cria pedido de substituição pendente", async () => {
    const { unit, teacher, session } = await createBasicFixtures();
    const substituto = await createTestTeacher(unit.id);
    const pedido = await pedirSubstituicao(teacher.id, { sessionId: session.id, professorSubstitutoId: substituto.id, motivo: "Viagem" });
    expect(pedido.status).toBe("PENDENTE");
    expect(pedido.substituteTeacherId).toBe(substituto.id);
  });
});

describe("tema e playlist", () => {
  it("atualiza o tema da aula", async () => {
    const { teacher, session } = await createBasicFixtures();
    const atualizado = await atualizarTemaPlaylist(teacher.id, session.id, { tema: "Rock Night", playlistUrl: "https://open.spotify.com/x" });
    expect(atualizado.theme).toBe("Rock Night");
  });

  it("busca o tema já salvo, para a tela pré-carregar o formulário", async () => {
    const { teacher, session } = await createBasicFixtures();
    expect(await buscarTemaPlaylist(teacher.id, session.id)).toEqual({ tema: "", playlistUrl: "" });

    await atualizarTemaPlaylist(teacher.id, session.id, { tema: "Rock Night", playlistUrl: "https://open.spotify.com/x" });
    expect(await buscarTemaPlaylist(teacher.id, session.id)).toEqual({ tema: "Rock Night", playlistUrl: "https://open.spotify.com/x" });
  });
});

describe("meuDesempenho", () => {
  it("calcula lotação média e avaliação média do mês", async () => {
    const { unit, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });
    await prisma.classSession.update({ where: { id: session.id }, data: { status: "FINALIZADA" } });
    await prisma.classRating.create({ data: { sessionId: session.id, memberId: member1.id, bookingId, nota: 5 } });

    const desempenho = await meuDesempenho(teacher.id);
    expect(desempenho).toHaveLength(1);
    expect(desempenho[0].avaliacaoMedia).toBe(5);
    expect(desempenho[0].lotacaoMediaPercent).toBeGreaterThan(0);
  });
});
