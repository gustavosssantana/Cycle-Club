import { z } from "zod";

export const periodoQuerySchema = z.object({
  de: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  ate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type PeriodoQuery = z.infer<typeof periodoQuerySchema>;

/**
 * Pacotes de crédito e planos mensais, editáveis pela gestão
 * (EVO-CLIENTE.md item 2: "nada fixo no código"). `creditos` só se aplica
 * a PACOTE_CREDITO — PLANO_MENSAL é sempre ilimitado (null), forçado no
 * service mesmo que o campo venha preenchido por engano.
 */
// PLANOS.md item 1: regra de credito alem da ja existente (pacote com
// validade, null = padrao) — 4/8 aulas por mes sem acumulo, ou ilimitado
// com no maximo 1 reserva por dia.
export const creditRuleSchema = z.enum(["MENSAL_SEM_ACUMULO", "UM_POR_DIA"]).nullable().optional();

export const criarProdutoSchema = z.object({
  tipo: z.enum(["PACOTE_CREDITO", "PLANO_MENSAL"]),
  nome: z.string().min(2, "Informe o nome."),
  descricao: z.string().max(500).optional(),
  precoReais: z.number().positive("O preço deve ser maior que zero."),
  creditos: z.number().int().positive().nullable().optional(),
  duracaoDias: z.number().int().positive("Informe a validade em dias."),
  // PLANOS.md item 1: tabela oficial com 3 fases de preco + ID do contrato
  // EVO por fase, tudo editavel pela gestao (nunca fixo no codigo).
  codigo: z.string().max(60).nullable().optional(),
  // AJUSTES-PREVENDA.md item 2: nome amigavel pro aluno/publico - "CC ..." é
  // so pra gestao/EVO, nunca aparece fora dali.
  nomeExibicao: z.string().max(120).nullable().optional(),
  precoReaisPreVenda: z.number().positive().nullable().optional(),
  precoReaisInauguracao: z.number().positive().nullable().optional(),
  disponivelPreVenda: z.boolean().optional(),
  evoContratoIdPreVenda: z.string().max(100).nullable().optional(),
  evoContratoIdInauguracao: z.string().max(100).nullable().optional(),
  evoContratoIdRegular: z.string().max(100).nullable().optional(),
  creditRule: creditRuleSchema,
  requiresOverallContract: z.boolean().optional(),
  maxUsosPorCpf: z.number().int().positive().nullable().optional(),
});
export type CriarProdutoInput = z.infer<typeof criarProdutoSchema>;

export const atualizarProdutoSchema = z.object({
  nome: z.string().min(2).optional(),
  descricao: z.string().max(500).nullable().optional(),
  precoReais: z.number().positive().optional(),
  creditos: z.number().int().positive().nullable().optional(),
  duracaoDias: z.number().int().positive().optional(),
  ativo: z.boolean().optional(),
  codigo: z.string().max(60).nullable().optional(),
  nomeExibicao: z.string().max(120).nullable().optional(),
  precoReaisPreVenda: z.number().positive().nullable().optional(),
  precoReaisInauguracao: z.number().positive().nullable().optional(),
  disponivelPreVenda: z.boolean().optional(),
  evoContratoIdPreVenda: z.string().max(100).nullable().optional(),
  evoContratoIdInauguracao: z.string().max(100).nullable().optional(),
  evoContratoIdRegular: z.string().max(100).nullable().optional(),
  creditRule: creditRuleSchema,
  requiresOverallContract: z.boolean().optional(),
  maxUsosPorCpf: z.number().int().positive().nullable().optional(),
});
export type AtualizarProdutoInput = z.infer<typeof atualizarProdutoSchema>;

// PLANOS.md item 1/3: fases de preco e limite de fundadores, editaveis
// pela gestao (data em que a pre-venda vira inauguracao e em que o preco
// regular comeca, mais o limite de 60 vagas de fundador).
export const atualizarFasesPrecoSchema = z.object({
  inauguracaoEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD."),
  precoRegularDesdeEm: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato AAAA-MM-DD."),
  founderLimiteIlimitados: z.number().int().positive(),
});
export type AtualizarFasesPrecoInput = z.infer<typeof atualizarFasesPrecoSchema>;

export const registrarVendaBalcaoFundadorSchema = z.object({
  nota: z.string().max(300).optional(),
});
export type RegistrarVendaBalcaoFundadorInput = z.infer<typeof registrarVendaBalcaoFundadorSchema>;

export const marcarBikeManutencaoSchema = z.object({
  roomSpotId: z.string().min(1),
  motivo: z.string().max(500).optional(),
});

/** Editor do mapa da sala (EVO.md/EVO-CLIENTE.md item 3): posição, se é a
 * bike do professor e se aparece no mapa — tudo editável pela gestão. */
export const editarBikeSchema = z.object({
  row: z.number().int(),
  col: z.number().int(),
  isProfessorSpot: z.boolean(),
  visible: z.boolean(),
});
export type EditarBikeInput = z.infer<typeof editarBikeSchema>;

export const aprovarAjusteHorarioSchema = z.object({
  aprovado: z.boolean(),
  comentario: z.string().max(500).optional(),
});
export type AprovarAjusteHorarioInput = z.infer<typeof aprovarAjusteHorarioSchema>;

export const aprovarSubstituicaoSchema = z.object({
  aprovado: z.boolean(),
  comentario: z.string().max(500).optional(),
});
export type AprovarSubstituicaoInput = z.infer<typeof aprovarSubstituicaoSchema>;

// SEGURANCA.md item A12 (LGPD): pedido de exclusão de conta, decidido pela gestão.
export const solicitarExclusaoSchema = z.object({
  motivo: z.string().max(500).optional(),
});
export type SolicitarExclusaoInput = z.infer<typeof solicitarExclusaoSchema>;

export const decidirExclusaoSchema = z.object({
  aprovado: z.boolean(),
  comentario: z.string().max(500).optional(),
});
export type DecidirExclusaoInput = z.infer<typeof decidirExclusaoSchema>;

export const atualizarConfiguracoesSchema = z.object({
  prazoCancelamentoHoras: z.number().int().min(0).max(72).optional(),
  pontosPorAula: z.number().int().min(0).optional(),
  diasAlunoSumido: z.number().int().min(1).optional(),
  lembreteAulaHoras: z.number().int().min(0).max(48).optional(),
  automacoesAtivas: z.record(z.string(), z.boolean()).optional(),
  // EVO.md Etapa 2: o EVO é da academia inteira — filtra só a atividade do
  // Cycle Club (nome configurável, porque outras podem entrar depois).
  evoAtividadeFiltro: z.string().max(200).nullable().optional(),
  // Lista configurável de contratos do EVO que aparecem no catálogo da loja.
  evoContratosPermitidos: z.array(z.string().max(200)).optional(),
  // OPCAO-B.md item 7: enviar presença ao EVO é opcional, desligado por padrão.
  sincronizarPresencaComEvo: z.boolean().optional(),
});
export type AtualizarConfiguracoesInput = z.infer<typeof atualizarConfiguracoesSchema>;

export const dispararEmailSchema = z.object({
  assunto: z.string().min(2, "Informe o assunto."),
  corpo: z.string().min(2, "Informe o conteudo do e-mail."),
  destinatarios: z.object({
    tipo: z.enum(["TODOS", "PLANO", "MODALIDADE", "SUMIDOS", "ANIVERSARIANTES_MES"]),
    planoId: z.string().optional(),
    modalidade: z.enum(["BIKE", "HIIT", "BOOTCAMP", "GYM"]).optional(),
  }),
});
export type DispararEmailInput = z.infer<typeof dispararEmailSchema>;

export const simularWebhookSchema = z.object({
  eventType: z.enum(["RESERVA", "VENDA", "PRESENCA", "CADASTRO"]),
  payload: z.record(z.string(), z.unknown()).default({}),
});
export type SimularWebhookInput = z.infer<typeof simularWebhookSchema>;

export const ajustarHorarioSchema = z.object({
  sessionId: z.string().min(1),
  novaData: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  novoHorarioInicio: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  motivo: z.string().min(2, "Explique o motivo do ajuste."),
});
export type AjustarHorarioInput = z.infer<typeof ajustarHorarioSchema>;

export const pedirSubstituicaoSchema = z.object({
  sessionId: z.string().min(1),
  professorSubstitutoId: z.string().min(1),
  motivo: z.string().min(2, "Explique o motivo da substituicao."),
});
export type PedirSubstituicaoInput = z.infer<typeof pedirSubstituicaoSchema>;

export const temaPlaylistSchema = z.object({
  tema: z.string().max(200).optional(),
  playlistUrl: z.string().url().optional().or(z.literal("")),
});
export type TemaPlaylistInput = z.infer<typeof temaPlaylistSchema>;
