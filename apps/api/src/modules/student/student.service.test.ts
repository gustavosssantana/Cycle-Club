import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { createBasicFixtures, createTestMember, createTestProduct, createTestSession, giveMembership } from "../../test/fixtures.js";
import { criarReserva } from "../agenda/booking.service.js";
import { finalizarCompra } from "../checkout/checkout.service.js";
import { adicionarAoCarrinho } from "../checkout/cart.service.js";
import { listarHistorico } from "./historico.service.js";
import { estatisticasPessoais } from "./stats.service.js";
import { conquistas } from "./achievements.service.js";
import { atualizarPreferenciaRanking, minhaPreferenciaRanking, rankingDoMes } from "./ranking.service.js";
import { meusPontos, resgatarPontos } from "./points.service.js";
import { meuLinkIndicacao } from "./referral.service.js";
import { avaliarAula } from "./reviews.service.js";
import { gerarIcsDaReserva } from "./ics.service.js";

async function criarAulaEMarcarPresente(unitId: string, memberId: string, sessionId: string) {
  await giveMembership(memberId, unitId, { credits: 5 });
  const { bookingId } = await criarReserva(memberId, { sessionId, spotNumber: 1 });
  await getEvoClient().setAttendance(bookingId, 0);
  return prisma.booking.findUniqueOrThrow({ where: { id: bookingId } });
}

describe("histórico e avaliação", () => {
  it("mostra a aula no histórico e permite avaliar depois da presença", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    const booking = await criarAulaEMarcarPresente(unit.id, member1.id, session.id);

    const historico = await listarHistorico(member1.id);
    expect(historico.itens[0].status).toBe("PRESENTE");
    expect(historico.itens[0].avaliado).toBe(false);

    await avaliarAula(member1.id, booking.id, { nota: 5, comentario: "Ótima aula!" });
    const depois = await listarHistorico(member1.id);
    expect(depois.itens[0].avaliado).toBe(true);

    await expect(avaliarAula(member1.id, booking.id, { nota: 4 })).rejects.toThrow();
  });

  it("mostra a regra de cancelamento (padrão 3h) e quantas horas faltam para reservas futuras (EVO-CLIENTE.md, item 5)", async () => {
    const { unit, activity, teacher, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const { itens, cancellationHours } = await listarHistorico(member1.id);
    expect(cancellationHours).toBe(3);

    const item = itens.find((i) => i.bookingId === bookingId);
    expect(item?.status).toBe("RESERVADA");
    // Fixture padrão agenda a aula para 1 dia no futuro — bem mais que 3h.
    expect(item?.horasAteAula).toBeGreaterThan(3);

    const outraSessao = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 2, daysFromToday: 2 });
    const outraReserva = await criarAulaEMarcarPresente(unit.id, member1.id, outraSessao.id);
    const depois = await listarHistorico(member1.id);
    // Aula já com presença marcada não tem "horas até a aula" (não é mais cancelável).
    expect(depois.itens.find((i) => i.bookingId === outraReserva.id)?.horasAteAula).toBeNull();
  });

  it("pagina o histórico — página além do total vem vazia, sem repetir a 1ª (MELHORIAS.md Fase 1)", async () => {
    const { unit, activity, teacher, member1 } = await createBasicFixtures();
    for (let i = 0; i < 3; i++) {
      const sessao = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 2, daysFromToday: i + 1 });
      await criarAulaEMarcarPresente(unit.id, member1.id, sessao.id);
    }

    const pagina1 = await listarHistorico(member1.id, 1);
    expect(pagina1.pagina).toBe(1);
    expect(pagina1.itens.length).toBeGreaterThanOrEqual(3);
    expect(pagina1.temMais).toBe(false);

    // 3 itens no total: a página 2 (que pula os 30 primeiros) vem vazia.
    const pagina2 = await listarHistorico(member1.id, 2);
    expect(pagina2.itens).toHaveLength(0);
    expect(pagina2.temMais).toBe(false);
  });
});

describe("estatísticas", () => {
  it("contabiliza a aula presente nas estatísticas", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await criarAulaEMarcarPresente(unit.id, member1.id, session.id);

    const stats = await estatisticasPessoais(member1.id);
    expect(stats.totalAulas).toBe(1);
    expect(stats.modalidadeFavorita).toBe("BIKE");
    expect(stats.totalHoras).toBeGreaterThan(0);
  });
});

describe("conquistas", () => {
  it("mostra os marcos conquistados e a sequência de semanas", async () => {
    const { member1, session } = await createBasicFixtures();
    await prisma.milestoneAward.create({ data: { memberId: member1.id, milestone: 10 } });
    // `session` da fixture é "amanhã" por padrão — perto de virar a semana
    // ISO (ex.: teste rodando num domingo), isso cairia na semana errada.
    // Fixa pra "agora" pra sempre cair na semana ISO atual.
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date() } });
    await prisma.booking.create({ data: { sessionId: session.id, memberId: member1.id, status: "PRESENTE" } });

    const resultado = await conquistas(member1.id);
    expect(resultado.marcos.find((m) => m.milestone === 10)?.conquistado).toBe(true);
    expect(resultado.marcos.find((m) => m.milestone === 50)?.conquistado).toBe(false);
    expect(resultado.sequenciaSemanas).toBeGreaterThanOrEqual(1);
  });
});

describe("ranking", () => {
  it("só aparece quem optou por aparecer e tem aula no mês", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await atualizarPreferenciaRanking(member1.id, true);
    await prisma.classSession.update({ where: { id: session.id }, data: { startsAt: new Date() } });
    await prisma.booking.create({ data: { sessionId: session.id, memberId: member1.id, status: "PRESENTE" } });

    const ranking = await rankingDoMes(unit.id);
    expect(ranking.some((r) => r.memberId === member1.id)).toBe(true);
  });

  it("busca a preferência já salva, para a tela pré-carregar o switch", async () => {
    const { member1 } = await createBasicFixtures();
    expect(await minhaPreferenciaRanking(member1.id)).toBe(false);

    await atualizarPreferenciaRanking(member1.id, true);
    expect(await minhaPreferenciaRanking(member1.id)).toBe(true);
  });
});

describe("pontos", () => {
  it("resgata um cupom quando tem saldo suficiente, e recusa quando não tem", async () => {
    const { member1 } = await createBasicFixtures();
    await expect(resgatarPontos(member1.id)).rejects.toThrow();

    await getEvoClient().addFitcoins(member1.evoMemberId, 100);
    const resultado = await resgatarPontos(member1.id);
    expect(resultado.cupom).toMatch(/^PONTOS-/);

    const saldo = await meusPontos(member1.id);
    expect(saldo.saldo).toBe(0);
  });
});

describe("indicação", () => {
  it("recompensa quem indicou na primeira compra do indicado", async () => {
    const { unit, member1: referrer } = await createBasicFixtures();
    const indicado = await createTestMember(unit.id);
    const produto = await createTestProduct(unit.id, { credits: 5, priceCents: 10000 });

    const link = await meuLinkIndicacao(referrer.id);
    expect(link.codigo).toBe(referrer.referralCode);

    await adicionarAoCarrinho(indicado.id, { produtoId: produto.id, quantidade: 1 });
    await finalizarCompra(indicado.id, { metodoPagamento: "CARTAO", codigoIndicacao: link.codigo });

    const atualizado = await prisma.member.findUniqueOrThrow({ where: { id: indicado.id } });
    expect(atualizado.referredByMemberId).toBe(referrer.id);

    const cupomDoReferrer = await prisma.coupon.findFirst({ where: { memberOnlyId: referrer.id, source: "INDICACAO" } });
    expect(cupomDoReferrer).toBeTruthy();
  });
});

describe("gerarIcsDaReserva", () => {
  it("gera um arquivo .ics válido para a reserva", async () => {
    const { unit, member1, session } = await createBasicFixtures();
    await giveMembership(member1.id, unit.id, { credits: 5 });
    const { bookingId } = await criarReserva(member1.id, { sessionId: session.id, spotNumber: 1 });

    const ics = await gerarIcsDaReserva(member1.id, bookingId);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("END:VEVENT");
  });
});
