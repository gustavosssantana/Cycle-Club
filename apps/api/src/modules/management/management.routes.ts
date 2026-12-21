import type { FastifyInstance } from "fastify";
import type { UserRole } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import {
  aprovarAjusteHorarioSchema,
  aprovarSubstituicaoSchema,
  atualizarConfiguracoesSchema,
  atualizarCupomSchema,
  atualizarFasesPrecoSchema,
  atualizarProdutoSchema,
  atualizarUsuarioStaffSchema,
  criarCupomSchema,
  criarProdutoSchema,
  criarUsuarioStaffSchema,
  decidirExclusaoSchema,
  dispararEmailSchema,
  editarBikeSchema,
  marcarBikeManutencaoSchema,
  periodoQuerySchema,
  registrarVendaBalcaoFundadorSchema,
} from "@cycle-club/shared";
import { z } from "zod";
import { requireAuth } from "../auth/session.js";
import { logAudit, listarAuditLog } from "../audit/audit.service.js";
import { getPainel } from "./dashboard.service.js";
import { comparativoModalidades, mapaUsoSala, painelLotacao } from "./reports-occupancy.service.js";
import { linhasPagamentosParaExcel, listarInadimplentes, listarPagos, previsaoReceita, relatorioFinanceiro } from "./reports-financial.service.js";
import { alunosSumidos, enviarCupomVolta, funilExperimental, quemNaoRenovou } from "./reports-students.service.js";
import { desempenhoProfessores } from "./reports-teachers.service.js";
import { buildExcelBuffer } from "./excel.js";
import { editarBike, liberarBike, listarBikes, marcarBikeManutencao } from "./bikes.service.js";
import { atualizarCupom, criarCupom, listarCupons } from "./coupons.service.js";
import { atualizarProduto, criarProduto, listarProdutosGestao } from "./products.service.js";
import { decidirAjusteHorario, decidirSubstituicao, listarAjustesPendentes, listarSubstituicoesPendentes } from "./approvals.service.js";
import { atualizarConfiguracoes, atualizarTextoEmail, getConfiguracoes, listarTextosEmail } from "./settings.service.js";
import { atualizarUsuarioStaff, criarUsuarioStaff, listarEquipe } from "./staff.service.js";
import { dispararEmail, historicoDeDisparos, previewDestinatarios } from "./broadcast-email.service.js";
import { revogarAparelhosDoAluno } from "./member-security.service.js";
import { sincronizarAgenda } from "../agenda/agenda-sync.service.js";
import { sincronizarFinanceiroBalcao } from "./financeiro-sync.service.js";
import { decidirExclusao, listarPedidosExclusao } from "./privacy-requests.service.js";
import { atualizarFasesPreco, getFasesPrecoGestao, listarVagasDeFundador, registrarVendaBalcaoFundador } from "./pre-venda-admin.service.js";
import { criarFotoProjeto, listarFotosProjeto, removerFotoProjeto } from "./project-photos.service.js";
import { telao } from "./telao.service.js";

const GESTAO_ROLES: UserRole[] = ["ADMIN", "FINANCEIRO"];
const diasQuerySchema = z.object({ dias: z.coerce.number().int().positive().default(15) });
const templateParamSchema = z.object({ template: z.string() });
const templateBodySchema = z.object({ subject: z.string().min(1), bodyHtml: z.string().min(1) });

export async function managementRoutes(app: FastifyInstance) {
  // --- Painel ---------------------------------------------------------------
  app.get("/gestao/painel", { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) }, async (request, reply) => {
    reply.send(await getPainel(request.auth!.unitId));
  });

  /** REDESIGN-4.md item 5(d): "Modo Telão" — tela cheia pro estúdio, auto-atualizável pelo front. */
  app.get("/gestao/telao", { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) }, async (request, reply) => {
    reply.send(await telao(request.auth!.unitId));
  });

  /**
   * "Atualizar grade" (OPCAO-B.md, item 3) — copia a grade do EVO pro
   * nosso banco sob demanda, além do job diário de madrugada.
   */
  app.post("/gestao/agenda/sincronizar", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const resultado = await sincronizarAgenda();
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "ATUALIZAR",
      entity: "ClassSession",
      description: `Atualizou a grade manualmente: ${resultado.criadas} nova(s), ${resultado.atualizadas} atualizada(s), ${resultado.ignoradas} ignorada(s).`,
    });
    reply.send(resultado);
  });

  /**
   * "Sincronizar financeiro agora" (OPCAO-B.md, "Financeiro completo no
   * nosso sistema") — traz vendas de balcão (direto no EVO) pro nosso
   * banco sob demanda, além do job diário de madrugada.
   */
  app.post("/gestao/financeiro/sincronizar", { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) }, async (request, reply) => {
    const resultado = await sincronizarFinanceiroBalcao();
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "ATUALIZAR",
      entity: "Sale",
      description: `Sincronizou financeiro manualmente: ${resultado.criadas} venda(s) de balcão, ${resultado.ignoradas} ignorada(s).`,
    });
    reply.send(resultado);
  });

  // --- Relatorios -------------------------------------------------------------
  app.get(
    "/gestao/relatorios/lotacao",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send(await painelLotacao(request.auth!.unitId, periodo));
    },
  );

  app.get(
    "/gestao/relatorios/lotacao/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      const dados = await painelLotacao(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "Lotacao",
        [
          { header: "Dia da semana", key: "diaSemana" },
          { header: "Horário", key: "hora" },
          { header: "Ocupação (%)", key: "ocupacao" },
          { header: "Aulas", key: "aulas" },
        ],
        dados.porHorarioEDia.map((d) => ({ diaSemana: d.diaSemana, hora: d.hora, ocupacao: d.ocupacaoPercent, aulas: d.aulas })),
      );
      await logExportAudit(request, "Lotação");
      enviarExcel(reply, "lotacao.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/mapa-sala",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send({ bikes: await mapaUsoSala(request.auth!.unitId, periodo) });
    },
  );

  app.get(
    "/gestao/relatorios/mapa-sala/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      const dados = await mapaUsoSala(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "MapaDaSala",
        [
          { header: "Bike", key: "spotNumber" },
          { header: "Vezes escolhida", key: "vezes" },
        ],
        dados.map((d) => ({ spotNumber: d.spotNumber, vezes: d.vezesEscolhida })),
      );
      await logExportAudit(request, "Mapa de uso da sala");
      enviarExcel(reply, "mapa-sala.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/financeiro",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send(await relatorioFinanceiro(request.auth!.unitId, periodo));
    },
  );

  app.get(
    "/gestao/relatorios/financeiro/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      const dados = await relatorioFinanceiro(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "Financeiro",
        [
          { header: "Mês", key: "mes" },
          { header: "Receita (R$)", key: "receita" },
        ],
        dados.receitaPorMes.map((m) => ({ mes: m.mes, receita: (m.receitaCents / 100).toFixed(2) })),
      );
      await logExportAudit(request, "Financeiro");
      enviarExcel(reply, "financeiro.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/pagamentos",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send({ pagos: await listarPagos(request.auth!.unitId, periodo), inadimplentes: await listarInadimplentes(request.auth!.unitId) });
    },
  );

  app.get(
    "/gestao/relatorios/pagamentos/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      // A tela combina pagos (filtrados pelo período De/Até) e inadimplentes
      // num único quadro com chips de status — o Excel precisa trazer a
      // mesma combinação, não só os inadimplentes, senão não bate com o que
      // a tela mostra quando um período é escolhido.
      const periodo = periodoQuerySchema.parse(request.query);
      const linhas = await linhasPagamentosParaExcel(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "Pagamentos",
        [
          { header: "Aluno", key: "nome" },
          { header: "E-mail", key: "email" },
          { header: "Valor (R$)", key: "valor" },
          { header: "Vencimento", key: "vencimento" },
          { header: "Status", key: "status" },
        ],
        linhas,
      );
      await logExportAudit(request, "Pagamentos e inadimplência");
      enviarExcel(reply, "pagamentos.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/previsao-receita",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      reply.send({ previsao: await previsaoReceita(request.auth!.unitId) });
    },
  );

  app.get(
    "/gestao/relatorios/previsao-receita/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const dados = await previsaoReceita(request.auth!.unitId);
      const buffer = await buildExcelBuffer(
        "PrevisaoReceita",
        [
          { header: "Mês", key: "mes" },
          { header: "Receita prevista (R$)", key: "receita" },
        ],
        dados.map((d) => ({ mes: d.mes, receita: (d.receitaPrevistaCents / 100).toFixed(2) })),
      );
      await logExportAudit(request, "Previsão de receita");
      enviarExcel(reply, "previsao-receita.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/nao-renovados",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      reply.send({ alunos: await quemNaoRenovou(request.auth!.unitId) });
    },
  );

  app.get(
    "/gestao/relatorios/nao-renovados/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const dados = await quemNaoRenovou(request.auth!.unitId);
      const buffer = await buildExcelBuffer(
        "NaoRenovados",
        [
          { header: "Aluno", key: "nome" },
          { header: "Encerrou em", key: "encerrou" },
        ],
        dados.map((d) => ({ nome: d.name, encerrou: d.endedAt })),
      );
      await logExportAudit(request, "Quem não renovou");
      enviarExcel(reply, "nao-renovados.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/sumidos",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const query = diasQuerySchema.parse(request.query);
      reply.send({ alunos: await alunosSumidos(request.auth!.unitId, query.dias) });
    },
  );

  app.get(
    "/gestao/relatorios/sumidos/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const query = diasQuerySchema.parse(request.query);
      const dados = await alunosSumidos(request.auth!.unitId, query.dias);
      const buffer = await buildExcelBuffer(
        "AlunosSumidos",
        [
          { header: "Aluno", key: "nome" },
          { header: "E-mail", key: "email" },
          { header: "Dias sem aula", key: "dias" },
          { header: "Última aula", key: "ultima" },
        ],
        dados.map((d) => ({ nome: d.nome, email: d.email, dias: d.diasSemAula, ultima: d.ultimaAula ?? "nunca" })),
      );
      await logExportAudit(request, "Alunos sumidos");
      enviarExcel(reply, "alunos-sumidos.xlsx", buffer);
    },
  );

  app.post(
    "/gestao/relatorios/sumidos/:memberId/cupom-volta",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { memberId } = request.params as { memberId: string };
      const resultado = await enviarCupomVolta(request.auth!.unitId, memberId);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: "CRIAR",
        entity: "Coupon",
        description: `Enviou cupom de reativação (${resultado.cupom}) para o aluno sumido.`,
      });
      reply.status(201).send(resultado);
    },
  );

  /**
   * "Revogável pela gestão" (EVO-CLIENTE.md item 7) — útil pra suporte
   * (aluno perdeu o celular, suspeita de acesso indevido): força 2FA de
   * novo em qualquer aparelho e encerra sessões ativas desse aluno.
   */
  app.post(
    "/gestao/alunos/:memberId/revogar-aparelhos",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { memberId } = request.params as { memberId: string };
      await revogarAparelhosDoAluno(request.auth!.unitId, request.auth!.staffId!, request.auth!.name, memberId);
      reply.status(200).send({ ok: true });
    },
  );

  app.get(
    "/gestao/relatorios/funil-experimental",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send(await funilExperimental(request.auth!.unitId, periodo));
    },
  );

  app.get(
    "/gestao/relatorios/funil-experimental/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      const dados = await funilExperimental(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "FunilExperimental",
        [
          { header: "Etapa", key: "etapa" },
          { header: "Quantidade", key: "quantidade" },
        ],
        [
          { etapa: "Agendou", quantidade: dados.agendou },
          { etapa: "Compareceu", quantidade: dados.compareceu },
          { etapa: "Comprou", quantidade: dados.comprou },
        ],
      );
      await logExportAudit(request, "Funil da aula experimental");
      enviarExcel(reply, "funil-experimental.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/professores",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send({ professores: await desempenhoProfessores(request.auth!.unitId, periodo) });
    },
  );

  app.get(
    "/gestao/relatorios/professores/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      const dados = await desempenhoProfessores(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "Professores",
        [
          { header: "Professor", key: "nome" },
          { header: "Aulas", key: "aulas" },
          { header: "Ocupação (%)", key: "ocupacao" },
          { header: "Avaliação média", key: "avaliacao" },
        ],
        dados.map((d) => ({ nome: d.nome, aulas: d.aulas, ocupacao: d.ocupacaoMediaPercent, avaliacao: d.avaliacaoMedia ?? "" })),
      );
      await logExportAudit(request, "Desempenho dos professores");
      enviarExcel(reply, "professores.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/modalidades/exportar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      const dados = await comparativoModalidades(request.auth!.unitId, periodo);
      const buffer = await buildExcelBuffer(
        "Modalidades",
        [
          { header: "Modalidade", key: "modalidade" },
          { header: "Aulas", key: "aulas" },
          { header: "Ocupação (%)", key: "ocupacao" },
          { header: "Avaliação média", key: "avaliacao" },
        ],
        dados.map((d) => ({ modalidade: d.modalidade, aulas: d.aulas, ocupacao: d.ocupacaoPercent, avaliacao: d.avaliacaoMedia ?? "" })),
      );
      await logExportAudit(request, "Comparativo de modalidades");
      enviarExcel(reply, "modalidades.xlsx", buffer);
    },
  );

  app.get(
    "/gestao/relatorios/modalidades",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(GESTAO_ROLES) },
    async (request, reply) => {
      const periodo = periodoQuerySchema.parse(request.query);
      reply.send({ modalidades: await comparativoModalidades(request.auth!.unitId, periodo) });
    },
  );

  // --- Bikes ------------------------------------------------------------------
  app.get("/gestao/bikes", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send({ bikes: await listarBikes(request.auth!.unitId) });
  });

  app.post(
    "/gestao/bikes/manutencao",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const body = marcarBikeManutencaoSchema.parse(request.body);
      const bike = await marcarBikeManutencao(request.auth!.unitId, body.roomSpotId, body.motivo);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: "ATUALIZAR",
        entity: "RoomSpot",
        entityId: bike.id,
        description: `Colocou a bike ${bike.number} em manutenção.`,
      });
      reply.send(bike);
    },
  );

  app.post(
    "/gestao/bikes/:roomSpotId/liberar",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { roomSpotId } = request.params as { roomSpotId: string };
      const bike = await liberarBike(request.auth!.unitId, roomSpotId);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: "ATUALIZAR",
        entity: "RoomSpot",
        entityId: bike.id,
        description: `Liberou a bike ${bike.number}.`,
      });
      reply.send(bike);
    },
  );

  app.put(
    "/gestao/bikes/:roomSpotId",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { roomSpotId } = request.params as { roomSpotId: string };
      const body = editarBikeSchema.parse(request.body);
      const bike = await editarBike(request.auth!.unitId, roomSpotId, body);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: "ATUALIZAR",
        entity: "RoomSpot",
        entityId: bike.id,
        description: `Editou a posição/visibilidade da bike ${bike.number}.`,
      });
      reply.send(bike);
    },
  );

  // --- Cupons ------------------------------------------------------------------
  app.get("/gestao/cupons", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send({ cupons: await listarCupons(request.auth!.unitId) });
  });

  app.post("/gestao/cupons", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = criarCupomSchema.parse(request.body);
    const cupom = await criarCupom(request.auth!.unitId, request.auth!.staffId!, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "CRIAR",
      entity: "Coupon",
      entityId: cupom.id,
      description: `Criou o cupom ${cupom.code}.`,
    });
    reply.status(201).send(cupom);
  });

  app.put("/gestao/cupons/:couponId", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const { couponId } = request.params as { couponId: string };
    const body = atualizarCupomSchema.parse(request.body);
    const cupom = await atualizarCupom(request.auth!.unitId, couponId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "ATUALIZAR",
      entity: "Coupon",
      entityId: cupom.id,
      description: `Atualizou o cupom ${cupom.code}.`,
    });
    reply.send(cupom);
  });

  // --- Pacotes de credito e planos (EVO-CLIENTE.md item 2) ----------------------
  app.get("/gestao/produtos", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send({ produtos: await listarProdutosGestao(request.auth!.unitId) });
  });

  app.post("/gestao/produtos", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = criarProdutoSchema.parse(request.body);
    const produto = await criarProduto(request.auth!.unitId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "CRIAR",
      entity: "Product",
      entityId: produto.id,
      description: `Criou o pacote/plano "${produto.name}".`,
    });
    reply.status(201).send(produto);
  });

  app.put("/gestao/produtos/:productId", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const { productId } = request.params as { productId: string };
    const body = atualizarProdutoSchema.parse(request.body);
    const produto = await atualizarProduto(request.auth!.unitId, productId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "ATUALIZAR",
      entity: "Product",
      entityId: produto.id,
      description: `Atualizou o pacote/plano "${produto.name}".`,
    });
    reply.send(produto);
  });

  // --- Fases de preco e pre-venda (PLANOS.md) ------------------------------------
  app.get("/gestao/pre-venda/fases", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send(await getFasesPrecoGestao(request.auth!.unitId));
  });

  app.put("/gestao/pre-venda/fases", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = atualizarFasesPrecoSchema.parse(request.body);
    const fases = await atualizarFasesPreco(request.auth!.unitId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "ATUALIZAR",
      entity: "Settings",
      entityId: request.auth!.unitId,
      description: "Atualizou as datas das fases de preço e o limite de fundadores.",
    });
    reply.send(fases);
  });

  app.get("/gestao/pre-venda/fundador", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send({ vagas: await listarVagasDeFundador(request.auth!.unitId) });
  });

  app.post(
    "/gestao/pre-venda/fundador/balcao",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const body = registrarVendaBalcaoFundadorSchema.parse(request.body ?? {});
      const fases = await registrarVendaBalcaoFundador(request.auth!.unitId, request.auth!.staffId!, body);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: "CRIAR",
        entity: "FounderSlot",
        entityId: request.auth!.unitId,
        description: "Registrou 1 venda de balcão de plano ilimitado fundador.",
      });
      reply.status(201).send(fases);
    },
  );

  app.get("/gestao/pre-venda/fotos", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send({ fotos: await listarFotosProjeto(request.auth!.unitId) });
  });

  app.post("/gestao/pre-venda/fotos", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const file = await request.file();
    if (!file) throw AppError.regraNegocio("Envie uma imagem.");
    const buffer = await file.toBuffer();
    const captionField = file.fields.caption;
    const caption =
      captionField && !Array.isArray(captionField) && captionField.type === "field" && typeof captionField.value === "string"
        ? captionField.value
        : undefined;
    const foto = await criarFotoProjeto(request.auth!.unitId, { mimeType: file.mimetype, buffer, caption });
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "CRIAR",
      entity: "ProjectPhoto",
      entityId: foto.id,
      description: "Enviou uma foto do projeto para a página de pré-venda.",
    });
    reply.status(201).send(foto);
  });

  app.delete(
    "/gestao/pre-venda/fotos/:photoId",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { photoId } = request.params as { photoId: string };
      await removerFotoProjeto(request.auth!.unitId, photoId);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: "EXCLUIR",
        entity: "ProjectPhoto",
        entityId: photoId,
        description: "Removeu uma foto do projeto da página de pré-venda.",
      });
      reply.status(204).send();
    },
  );

  // --- Aprovacoes ---------------------------------------------------------------
  app.get(
    "/gestao/aprovacoes/ajustes-horario",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      reply.send({ ajustes: await listarAjustesPendentes(request.auth!.unitId) });
    },
  );

  app.post(
    "/gestao/aprovacoes/ajustes-horario/:adjustmentId",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { adjustmentId } = request.params as { adjustmentId: string };
      const body = aprovarAjusteHorarioSchema.parse(request.body);
      const resultado = await decidirAjusteHorario(request.auth!.unitId, request.auth!.staffId!, adjustmentId, body);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: body.aprovado ? "APROVAR" : "REJEITAR",
        entity: "ScheduleAdjustment",
        entityId: adjustmentId,
        description: `${body.aprovado ? "Aprovou" : "Rejeitou"} um pedido de ajuste de horário.`,
      });
      reply.send(resultado);
    },
  );

  app.get(
    "/gestao/aprovacoes/substituicoes",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      reply.send({ substituicoes: await listarSubstituicoesPendentes(request.auth!.unitId) });
    },
  );

  app.post(
    "/gestao/aprovacoes/substituicoes/:requestId",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { requestId } = request.params as { requestId: string };
      const body = aprovarSubstituicaoSchema.parse(request.body);
      const resultado = await decidirSubstituicao(request.auth!.unitId, request.auth!.staffId!, requestId, body);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: body.aprovado ? "APROVAR" : "REJEITAR",
        entity: "SubstitutionRequest",
        entityId: requestId,
        description: `${body.aprovado ? "Aprovou" : "Rejeitou"} um pedido de substituição.`,
      });
      reply.send(resultado);
    },
  );

  // --- Pedidos de exclusão de dados (SEGURANCA.md item A12 — LGPD) -----------
  app.get(
    "/gestao/aprovacoes/exclusoes",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      reply.send({ pedidos: await listarPedidosExclusao(request.auth!.unitId) });
    },
  );

  app.post(
    "/gestao/aprovacoes/exclusoes/:requestId",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { requestId } = request.params as { requestId: string };
      const body = decidirExclusaoSchema.parse(request.body);
      const resultado = await decidirExclusao(request.auth!.unitId, request.auth!.staffId!, requestId, body);
      await logAudit({
        unitId: request.auth!.unitId,
        actorType: "STAFF",
        actorId: request.auth!.staffId,
        actorName: request.auth!.name,
        action: body.aprovado ? "APROVAR" : "REJEITAR",
        entity: "DataDeletionRequest",
        entityId: requestId,
        description: `${body.aprovado ? "Concluiu" : "Rejeitou"} um pedido de exclusão de dados.`,
      });
      reply.send(resultado);
    },
  );

  // --- Configuracoes -------------------------------------------------------------
  app.get("/gestao/configuracoes", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send(await getConfiguracoes(request.auth!.unitId));
  });

  app.put("/gestao/configuracoes", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = atualizarConfiguracoesSchema.parse(request.body);
    reply.send(await atualizarConfiguracoes(request.auth!.unitId, body));
  });

  app.get(
    "/gestao/configuracoes/emails",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      reply.send({ templates: await listarTextosEmail(request.auth!.unitId) });
    },
  );

  app.put(
    "/gestao/configuracoes/emails/:template",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const { template } = templateParamSchema.parse(request.params);
      const body = templateBodySchema.parse(request.body);
      reply.send(await atualizarTextoEmail(request.auth!.unitId, template, body));
    },
  );

  // --- Equipe ------------------------------------------------------------------
  app.get("/gestao/equipe", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    reply.send({ equipe: await listarEquipe(request.auth!.unitId) });
  });

  app.post("/gestao/equipe", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = criarUsuarioStaffSchema.parse(request.body);
    const staff = await criarUsuarioStaff(request.auth!.unitId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "CRIAR",
      entity: "StaffUser",
      entityId: staff.id,
      description: `Criou a conta de ${staff.name} (${staff.role}).`,
    });
    reply.status(201).send(staff);
  });

  app.put("/gestao/equipe/:staffId", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const { staffId } = request.params as { staffId: string };
    const body = atualizarUsuarioStaffSchema.parse(request.body);
    const staff = await atualizarUsuarioStaff(request.auth!.unitId, staffId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "ATUALIZAR",
      entity: "StaffUser",
      entityId: staff.id,
      description: `Atualizou a conta de ${staff.name}.`,
    });
    reply.send(staff);
  });

  // --- Disparo de e-mail ----------------------------------------------------------
  app.post(
    "/gestao/disparo-email/preview",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      const body = dispararEmailSchema.parse(request.body);
      reply.send(await previewDestinatarios(request.auth!.unitId, body.destinatarios));
    },
  );

  app.post("/gestao/disparo-email", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const body = dispararEmailSchema.parse(request.body);
    const resultado = await dispararEmail(request.auth!.unitId, body);
    await logAudit({
      unitId: request.auth!.unitId,
      actorType: "STAFF",
      actorId: request.auth!.staffId,
      actorName: request.auth!.name,
      action: "CRIAR",
      entity: "EmailMessage",
      description: `Disparou e-mail "${body.assunto}" para ${resultado.enviados} aluno(s).`,
    });
    reply.status(201).send(resultado);
  });

  app.get(
    "/gestao/disparo-email/historico",
    { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) },
    async (request, reply) => {
      reply.send({ historico: await historicoDeDisparos(request.auth!.unitId) });
    },
  );

  // --- Auditoria ---------------------------------------------------------------
  app.get("/gestao/auditoria", { schema: { tags: ["gestao"] }, preHandler: requireAuth(["ADMIN"]) }, async (request, reply) => {
    const { pagina } = z.object({ pagina: z.coerce.number().int().positive().default(1) }).parse(request.query);
    const registros = await listarAuditLog(request.auth!.unitId, 200, pagina);
    reply.send({ registros, pagina, temMais: registros.length === 200 });
  });
}

function enviarExcel(reply: import("fastify").FastifyReply, filename: string, buffer: Buffer) {
  reply.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  reply.header("Content-Disposition", `attachment; filename="${filename}"`);
  reply.send(buffer);
}

/**
 * SEGURANCA.md item A12 (LGPD): toda exportação de relatório (mesmo os
 * que não têm dado pessoal) fica registrada na auditoria — quem exportou
 * o quê e quando, pra rastrear extração de dados em massa.
 */
async function logExportAudit(request: import("fastify").FastifyRequest, relatorio: string): Promise<void> {
  await logAudit({
    unitId: request.auth!.unitId,
    actorType: "STAFF",
    actorId: request.auth!.staffId,
    actorName: request.auth!.name,
    action: "EXPORTAR",
    entity: "Relatorio",
    description: `Exportou o relatório "${relatorio}" em Excel.`,
  });
}
