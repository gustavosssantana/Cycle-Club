import { describe, expect, it } from "vitest";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures, createTestTeacher, uniqueSuffix } from "../../test/fixtures.js";
import { pedirAjusteHorario } from "../teacher/schedule-adjustment.service.js";
import { pedirSubstituicao } from "../teacher/substitution.service.js";
import { editarBike, liberarBike, listarBikes, marcarBikeManutencao } from "./bikes.service.js";
import { atualizarCupom, criarCupom, listarCupons } from "./coupons.service.js";
import { atualizarProduto, criarProduto, listarProdutosGestao } from "./products.service.js";
import { decidirAjusteHorario, decidirSubstituicao } from "./approvals.service.js";
import { atualizarConfiguracoes, getConfiguracoes } from "./settings.service.js";
import { atualizarUsuarioStaff, criarUsuarioStaff, listarEquipe } from "./staff.service.js";
import { dispararEmail, previewDestinatarios } from "./broadcast-email.service.js";
import { buildExcelBuffer } from "./excel.js";
import { listarAuditLog } from "../audit/audit.service.js";
import { enviarCupomVolta } from "./reports-students.service.js";
import { revogarAparelhosDoAluno } from "./member-security.service.js";
import { decidirExclusao, listarPedidosExclusao } from "./privacy-requests.service.js";
import { solicitarExclusao } from "../student/privacy.service.js";

describe("bikes", () => {
  it("coloca em manutenção e depois libera", async () => {
    const { unit } = await createBasicFixtures();
    const [bike] = await listarBikes(unit.id);

    const emManutencao = await marcarBikeManutencao(unit.id, bike.id, "Pneu furado");
    expect(emManutencao.inMaintenance).toBe(true);

    const liberada = await liberarBike(unit.id, bike.id);
    expect(liberada.inMaintenance).toBe(false);
  });

  it("edita posição, marca como bike do professor e esconde do mapa (EVO-CLIENTE.md item 3)", async () => {
    const { unit } = await createBasicFixtures();
    const [bike] = await listarBikes(unit.id);

    const editada = await editarBike(unit.id, bike.id, { row: 0, col: 5, isProfessorSpot: true, visible: false });
    expect(editada.row).toBe(0);
    expect(editada.col).toBe(5);
    expect(editada.isProfessorSpot).toBe(true);
    expect(editada.visible).toBe(false);
  });
});

describe("cupons", () => {
  it("cria, recusa código duplicado e desativa", async () => {
    const { unit, admin } = await criarAdmin();
    const cupom = await criarCupom(unit.id, admin.id, {
      codigo: "TESTE10",
      tipo: "PERCENTUAL",
      valor: 10,
      validoAte: "2027-12-31",
      limiteUso: 5,
    });
    expect(cupom.active).toBe(true);

    await expect(
      criarCupom(unit.id, admin.id, { codigo: "TESTE10", tipo: "PERCENTUAL", valor: 5, validoAte: "2027-12-31", limiteUso: 1 }),
    ).rejects.toThrow();

    const desativado = await atualizarCupom(unit.id, cupom.id, { ativo: false });
    expect(desativado.active).toBe(false);

    const lista = await listarCupons(unit.id);
    expect(lista.some((c) => c.code === "TESTE10")).toBe(true);
  });
});

describe("pacotes e planos (EVO-CLIENTE.md item 2 — configurável na gestão)", () => {
  it("cria um pacote de crédito, edita preço/validade e desativa", async () => {
    const { unit } = await createBasicFixtures();

    const pacote = await criarProduto(unit.id, {
      tipo: "PACOTE_CREDITO",
      nome: "10 créditos",
      precoReais: 199.9,
      creditos: 10,
      duracaoDias: 90,
    });
    expect(pacote.priceCents).toBe(19990);
    expect(pacote.credits).toBe(10);
    expect(pacote.durationDays).toBe(90);
    expect(pacote.active).toBe(true);

    const editado = await atualizarProduto(unit.id, pacote.id, { precoReais: 179.9, duracaoDias: 60 });
    expect(editado.priceCents).toBe(17990);
    expect(editado.durationDays).toBe(60);
    expect(editado.credits).toBe(10); // não mandou `creditos` — continua o mesmo

    const desativado = await atualizarProduto(unit.id, pacote.id, { ativo: false });
    expect(desativado.active).toBe(false);

    const lista = await listarProdutosGestao(unit.id);
    expect(lista.some((p) => p.id === pacote.id)).toBe(true);
  });

  it("plano mensal é sempre ilimitado, mesmo se mandarem um número de créditos por engano", async () => {
    const { unit } = await createBasicFixtures();

    const plano = await criarProduto(unit.id, { tipo: "PLANO_MENSAL", nome: "Mensal ilimitado", precoReais: 149.9, creditos: 30, duracaoDias: 30 });
    expect(plano.credits).toBeNull();

    const editado = await atualizarProduto(unit.id, plano.id, { creditos: 15 });
    expect(editado.credits).toBeNull();
  });
});

describe("aprovações", () => {
  it("aprova ajuste de horário e aplica a nova data/hora na aula", async () => {
    const { unit, teacher, session } = await createBasicFixtures();
    const { admin } = await criarAdmin(unit.id);
    const pedido = await pedirAjusteHorario(teacher.id, { sessionId: session.id, novoHorarioInicio: "15:00", motivo: "Conflito" });

    await decidirAjusteHorario(unit.id, admin.id, pedido.id, { aprovado: true });

    const atualizada = await prisma.classSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(atualizada.startsAt.getUTCHours()).toBe(18); // 15:00 SP = 18:00 UTC
  });

  it("aprova substituição e define o professor substituto na aula", async () => {
    const { unit, teacher, session } = await createBasicFixtures();
    const { admin } = await criarAdmin(unit.id);
    const substituto = await createTestTeacher(unit.id);

    const pedido = await pedirSubstituicao(teacher.id, { sessionId: session.id, professorSubstitutoId: substituto.id, motivo: "Viagem" });
    await decidirSubstituicao(unit.id, admin.id, pedido.id, { aprovado: true });

    const atualizada = await prisma.classSession.findUniqueOrThrow({ where: { id: session.id } });
    expect(atualizada.substituteTeacherId).toBe(substituto.id);
  });

  it("gestão de outra unidade não consegue decidir ajuste/substituição desta unidade (SEGURANCA.md item A3)", async () => {
    const { unit, teacher, session } = await createBasicFixtures();
    const { admin: adminDeOutraUnidade } = await criarAdmin();
    const pedidoAjuste = await pedirAjusteHorario(teacher.id, { sessionId: session.id, novoHorarioInicio: "15:00", motivo: "Conflito" });
    const substituto = await createTestTeacher(unit.id);
    const pedidoSubstituicao = await pedirSubstituicao(teacher.id, {
      sessionId: session.id,
      professorSubstitutoId: substituto.id,
      motivo: "Viagem",
    });

    await expect(decidirAjusteHorario(adminDeOutraUnidade.unitId, adminDeOutraUnidade.id, pedidoAjuste.id, { aprovado: true })).rejects.toThrow(
      AppError,
    );
    await expect(
      decidirSubstituicao(adminDeOutraUnidade.unitId, adminDeOutraUnidade.id, pedidoSubstituicao.id, { aprovado: true }),
    ).rejects.toThrow(AppError);
  });
});

describe("segurança entre unidades (SEGURANCA.md item A3 — IDOR)", () => {
  it("gestão de outra unidade não consegue mandar cupom de volta nem revogar aparelhos de aluno de outra unidade", async () => {
    const { member1 } = await createBasicFixtures();
    const { admin: adminDeOutraUnidade } = await criarAdmin();

    await expect(enviarCupomVolta(adminDeOutraUnidade.unitId, member1.id)).rejects.toThrow(AppError);
    await expect(
      revogarAparelhosDoAluno(adminDeOutraUnidade.unitId, adminDeOutraUnidade.id, adminDeOutraUnidade.name, member1.id),
    ).rejects.toThrow(AppError);
  });
});

describe("configurações", () => {
  it("atualiza prazo de cancelamento e pontos por aula", async () => {
    const { unit } = await createBasicFixtures();
    const atualizado = await atualizarConfiguracoes(unit.id, { prazoCancelamentoHoras: 4, pontosPorAula: 20 });
    expect(atualizado.cancellationHours).toBe(4);
    expect(atualizado.pointsPerClass).toBe(20);

    const config = await getConfiguracoes(unit.id);
    expect(config.cancellationHours).toBe(4);
  });

  it("salva o filtro de atividade e a lista de contratos do EVO (EVO.md Etapa 2)", async () => {
    const { unit } = await createBasicFixtures();
    await atualizarConfiguracoes(unit.id, {
      evoAtividadeFiltro: "Overall Cycle Club",
      evoContratosPermitidos: ["Cycle 1 Aula", "1 Crédito"],
    });

    const config = await getConfiguracoes(unit.id);
    expect(config.evoAtividadeFiltro).toBe("Overall Cycle Club");
    expect(config.evoContratosPermitidos).toEqual(["Cycle 1 Aula", "1 Crédito"]);
  });
});

describe("equipe", () => {
  it("cria e atualiza um usuário de gestão", async () => {
    const { unit } = await createBasicFixtures();
    const staff = await criarUsuarioStaff(unit.id, {
      nome: "Novo Financeiro",
      email: `novo.financeiro.${Date.now()}@example.com`,
      papel: "FINANCEIRO",
      senha: "Senha123!",
    });
    expect(staff.role).toBe("FINANCEIRO");

    const desativado = await atualizarUsuarioStaff(unit.id, staff.id, { ativo: false });
    expect(desativado.active).toBe(false);

    const equipe = await listarEquipe(unit.id);
    expect(equipe.some((s) => s.id === staff.id)).toBe(true);
  });

  it("nunca devolve passwordHash — nem ao criar, nem ao atualizar, nem ao listar (SEGURANCA.md item A11)", async () => {
    const { unit } = await createBasicFixtures();
    const staff = await criarUsuarioStaff(unit.id, {
      nome: "Sem Hash",
      email: `sem.hash.${Date.now()}@example.com`,
      papel: "PROFESSOR",
      senha: "Senha123!",
    });
    expect(staff).not.toHaveProperty("passwordHash");

    const atualizado = await atualizarUsuarioStaff(unit.id, staff.id, { nome: "Sem Hash Editado" });
    expect(atualizado).not.toHaveProperty("passwordHash");

    const equipe = await listarEquipe(unit.id);
    for (const membro of equipe) expect(membro).not.toHaveProperty("passwordHash");
  });
});

describe("pedidos de exclusão de dados (SEGURANCA.md item A12 — LGPD)", () => {
  it("gestão vê e decide o pedido; gestão de outra unidade não consegue decidir (SEGURANCA.md item A3)", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const { admin } = await criarAdmin(unit.id);
    const { admin: adminDeOutraUnidade } = await criarAdmin();
    await solicitarExclusao(member1.id, "Mudei de cidade.");

    const pendentes = await listarPedidosExclusao(unit.id);
    expect(pendentes.some((p) => p.memberId === member1.id)).toBe(true);
    const pedido = pendentes.find((p) => p.memberId === member1.id)!;

    await expect(decidirExclusao(adminDeOutraUnidade.unitId, adminDeOutraUnidade.id, pedido.id, { aprovado: true })).rejects.toThrow(
      AppError,
    );

    const concluido = await decidirExclusao(unit.id, admin.id, pedido.id, { aprovado: true });
    expect(concluido.status).toBe("CONCLUIDO");

    const aindaPendente = await listarPedidosExclusao(unit.id);
    expect(aindaPendente.some((p) => p.id === pedido.id)).toBe(false);
  });
});

describe("disparo de e-mail", () => {
  it("pré-visualiza e envia para todos os alunos ativos", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const preview = await previewDestinatarios(unit.id, { tipo: "TODOS" });
    expect(preview.total).toBeGreaterThanOrEqual(1);

    const resultado = await dispararEmail(unit.id, { assunto: "Promoção", corpo: "<p>Oi!</p>", destinatarios: { tipo: "TODOS" } });
    expect(resultado.enviados).toBeGreaterThanOrEqual(1);

    const email = await prisma.emailMessage.findFirst({ where: { toEmail: member1.email, template: "DISPARO_MANUAL" } });
    expect(email).toBeTruthy();
  });
});

describe("exportação Excel", () => {
  it("gera um .xlsx não vazio", async () => {
    const buffer = await buildExcelBuffer("Teste", [{ header: "Nome", key: "nome" }], [{ nome: "Fulano" }]);
    expect(buffer.length).toBeGreaterThan(0);
  });
});

describe("auditoria", () => {
  it("lista registros de auditoria da unidade", async () => {
    const { unit, admin } = await criarAdmin();
    await prisma.auditLog.create({
      data: { unitId: unit.id, actorType: "STAFF", actorId: admin.id, actorName: admin.name, action: "CRIAR", entity: "Teste", description: "Ação de teste." },
    });
    const registros = await listarAuditLog(unit.id);
    expect(registros.length).toBeGreaterThanOrEqual(1);
  });

  it("pagina sobre o limite — a 2ª página traz registros diferentes da 1ª (MELHORIAS.md Fase 1)", async () => {
    const { unit, admin } = await criarAdmin();
    for (let i = 0; i < 5; i++) {
      await prisma.auditLog.create({
        data: { unitId: unit.id, actorType: "STAFF", actorId: admin.id, actorName: admin.name, action: "CRIAR", entity: "Teste", description: `Registro ${i}` },
      });
    }

    const pagina1 = await listarAuditLog(unit.id, 2, 1);
    const pagina2 = await listarAuditLog(unit.id, 2, 2);
    expect(pagina1).toHaveLength(2);
    expect(pagina2).toHaveLength(2);
    const idsPagina1 = new Set(pagina1.map((r) => r.id));
    expect(pagina2.every((r) => !idsPagina1.has(r.id))).toBe(true);
  });
});

async function criarAdmin(existingUnitId?: string) {
  const { unit } = existingUnitId ? { unit: { id: existingUnitId } } : await createBasicFixtures();
  const admin = await prisma.staffUser.create({
    data: {
      unitId: unit.id,
      evoEmployeeId: uniqueSuffix(),
      name: "Admin Teste",
      email: `admin.teste.${uniqueSuffix()}@example.com`,
      passwordHash: "x",
      role: "ADMIN",
    },
  });
  return { unit, admin };
}
