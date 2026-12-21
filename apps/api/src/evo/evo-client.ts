import type {
  EvoActiveClient,
  EvoActivity,
  EvoAuthResult,
  EvoBookingResult,
  EvoCart,
  EvoEmployee,
  EvoExperimentalClassRequest,
  EvoFitcoins,
  EvoFitnessAssessment,
  EvoMember,
  EvoMemberMembership,
  EvoMemberSession,
  EvoMembership,
  EvoNotRenewed,
  EvoPixQrCode,
  EvoProspect,
  EvoReceivable,
  EvoSale,
  EvoSaleItem,
  EvoSaleRequest,
  EvoScheduleSlot,
  EvoService,
  EvoSessionDetail,
  EvoSuspensionRequest,
  EvoUnavailableSpot,
  EvoVoucher,
  EvoWorkout,
} from "@cycle-club/shared";

export interface EvoScheduleFilters {
  date?: string; // AAAA-MM-DD
  idActivity?: number;
  idTeacher?: number;
}

export interface EvoCreateProspectData {
  name: string;
  email: string;
  phone: string;
  origin?: string;
}

/** OPCAO-B.md, item 2: dados do cadastro local usados para vincular/criar no EVO. */
export interface EvoCreateMemberData {
  name: string;
  email: string;
  cpf: string;
  phone: string;
  birthDate: string; // AAAA-MM-DD
}

export interface EvoCreateVoucherData {
  code: string;
  type: "PERCENTUAL" | "VALOR_FIXO";
  value: number;
  validUntil: string;
  maxUses: number;
}

export interface EvoCreateCartItem {
  idMembership?: number;
  idService?: number;
  quantity: number;
}

/**
 * Tudo que o nosso sistema precisa do EVO, numa unica interface. Duas
 * implementacoes:
 *  - `MockEvoClient` (apps/api/src/evo/mock-evo-client.ts): dados falsos
 *    guardados no NOSSO banco. E o que roda hoje (`EVO_MODE=mock`).
 *  - `HttpEvoClient` (apps/api/src/evo/http-evo-client.ts): chamadas reais
 *    a API do EVO. Pronta, mas so roda com `EVO_MODE=live`.
 *
 * Nenhuma outra parte do sistema deve conhecer a diferenca entre as duas —
 * todo o resto do app depende so desta interface.
 */
export interface EvoClient {
  // --- Autenticacao do aluno -----------------------------------------------
  /** EVO: POST /api/v1/members/auth */
  authenticateMember(email: string, senha: string): Promise<EvoAuthResult | null>;
  /** EVO: GET /api/v1/members/resetPassword */
  resetPassword(email: string): Promise<void>;

  // --- Alunos ---------------------------------------------------------------
  /** EVO: GET /api/v2/members/{id} */
  getMember(idMember: number): Promise<EvoMember | null>;
  /** EVO: GET /api/v2/members */
  listMembers(): Promise<EvoMember[]>;
  /**
   * OPCAO-B.md, item 2 — cadastro local: busca um aluno que já existe no
   * EVO por CPF e/ou e-mail, pra vincular em vez de duplicar. So leitura
   * (permissão "Cliente – Consulta", que já temos).
   * EVO: GET /api/v2/members (TODO: conferir se a API aceita filtro por
   * documento/e-mail direto na query, ou se precisa paginar e filtrar
   * aqui — não confirmado com o EVO real ainda).
   */
  findMemberByDocument(cpf: string | undefined, email: string | undefined): Promise<EvoMember | null>;
  /**
   * OPCAO-B.md, item 2 — cria o aluno no EVO quando não existe lá ainda.
   * Exige a permissão "Cliente – Edição", que o token atual **não tem**
   * (confirmado na Etapa 2 do EVO.md: só "Cliente – Consulta"). O
   * `HttpEvoClient` lança erro claro em vez de tentar a chamada real —
   * ver DECISIONS.md.
   * EVO: TODO — endpoint ainda não confirmado (bloqueado pela permissão).
   */
  createMember(data: EvoCreateMemberData): Promise<EvoMember>;

  // --- Atividades e agenda ----------------------------------------------------
  /** EVO: GET /api/v1/activities */
  listActivities(): Promise<EvoActivity[]>;
  /** EVO: GET /api/v1/activities/schedule */
  getSchedule(filtros: EvoScheduleFilters): Promise<EvoScheduleSlot[]>;
  /** EVO: GET /api/v1/activities/schedule/detail */
  getSessionDetail(idConfiguration: number, date: string): Promise<EvoSessionDetail | null>;
  /** EVO: GET /api/v1/activities/list-unavailable-spots */
  listUnavailableSpots(idConfiguration: number, date: string): Promise<EvoUnavailableSpot[]>;
  /** EVO: POST /api/v2/activities/booking */
  book(idConfiguration: number, date: string, slotNumber: number | undefined, idMember: number): Promise<EvoBookingResult>;
  /** EVO: DELETE /api/v2/activities/booking */
  cancelBooking(idBooking: string, idMember: number): Promise<void>;
  /** EVO: POST /api/v2/activities/booking/change-status (0 presente, 1 falta, 2 falta justificada) */
  setAttendance(idBooking: string, status: 0 | 1 | 2): Promise<void>;
  /** EVO: GET /api/v2/activities/member/sessions */
  getMemberSessions(idMember: number): Promise<EvoMemberSession[]>;
  /** EVO: POST /api/v1/activities/schedule/experimental-class */
  createExperimentalClass(data: EvoExperimentalClassRequest): Promise<{ idProspect: string; idBooking: string }>;
  /**
   * Ajuste de horario pedido pelo professor. Pode nao existir na API do EVO
   * — a regra de negocio vive na nossa tabela `ScheduleAdjustment`, nunca
   * chamando este metodo de verdade hoje.
   * TODO: conferir se o EVO expoe algum endpoint equivalente quando
   * tivermos acesso a documentacao completa/credenciais (ver DECISIONS.md).
   */
  updateSchedule(idConfiguration: number, date: string, novoHorarioInicio: string): Promise<void>;

  // --- Prospeccao -------------------------------------------------------------
  /** EVO: POST /api/v1/prospects */
  createProspect(data: EvoCreateProspectData): Promise<EvoProspect>;
  /** EVO: GET /api/v1/prospects */
  listProspects(): Promise<EvoProspect[]>;

  // --- Planos e pacotes --------------------------------------------------------
  /** EVO: GET /api/v3/membership */
  listMemberships(): Promise<EvoMembership[]>;
  /** EVO: GET /api/v3/membermembership */
  getMemberMemberships(idMember: number): Promise<EvoMemberMembership[]>;
  /** EVO: POST /api/v1/membermembership/suspension */
  requestSuspension(data: EvoSuspensionRequest): Promise<void>;
  /**
   * PLANOS.md item 2: Add-on e Avulsa Aluno exigem contrato Overall (a
   * academia, fora do Cycle Club) ativo — checado 1x na compra e guardado
   * em `Member.overallContratoAtivo` (nunca checado de novo depois). Nao e
   * um endpoint novo do EVO: reaproveita `GET /api/v3/membermembership`
   * (mesma chamada de `getMemberMemberships`) e olha se existe algum
   * contrato que nao seja um dos nossos planos "CC ..." do Cycle Club.
   */
  temContratoOverallAtivo(idMember: number): Promise<boolean>;

  // --- Servicos, vendas e carrinho ----------------------------------------------
  /** EVO: GET /api/v1/service */
  listServices(): Promise<EvoService[]>;
  /** EVO: POST /api/v2/sales */
  createSale(data: EvoSaleRequest): Promise<EvoSale>;
  /** EVO: GET /api/v2/sales */
  listSales(idMember?: number): Promise<EvoSale[]>;
  /** EVO: GET /api/v1/carts/{id} */
  getCart(idCart: string): Promise<EvoCart | null>;
  /** EVO: POST /api/v1/carts */
  createCart(idMember: number, items: EvoCreateCartItem[]): Promise<EvoCart>;
  /** EVO: POST /api/v1/carts/{id}/forfeit */
  forfeitCart(idCart: string): Promise<void>;
  /** EVO: GET /api/v1/pix/qr-code */
  getPixQrCode(idSale: string): Promise<EvoPixQrCode>;

  // --- Cupons ------------------------------------------------------------------
  /** EVO: POST /api/v1/voucher/voucher-verify */
  verifyVoucher(code: string): Promise<EvoVoucher | null>;
  /** EVO: POST /api/v2/voucher */
  createVoucher(data: EvoCreateVoucherData): Promise<EvoVoucher>;

  // --- Financeiro ---------------------------------------------------------------
  /** EVO: GET /api/v1/receivables */
  getReceivables(idMember?: number): Promise<EvoReceivable[]>;
  /** EVO: GET /api/v1/receivables/debtors */
  getDebtors(): Promise<EvoReceivable[]>;
  /** EVO: GET /api/v2/management/activeclients */
  getActiveClients(): Promise<EvoActiveClient[]>;
  /** EVO: GET /api/v2/management/not-renewed */
  getNotRenewed(): Promise<EvoNotRenewed[]>;

  // --- Fitcoins, avaliacao fisica e treino ----------------------------------------
  /** EVO: GET /api/v1/members/fitcoins */
  getFitcoins(idMember: number): Promise<EvoFitcoins>;
  /** EVO: PUT /api/v1/members/fitcoins */
  addFitcoins(idMember: number, amount: number): Promise<EvoFitcoins>;
  /** EVO: GET /api/v2/fitness-assessment */
  getFitnessAssessments(idMember: number): Promise<EvoFitnessAssessment[]>;
  /** EVO: GET /api/v2/workout/default-client-workout */
  getWorkouts(idMember: number): Promise<EvoWorkout[]>;

  // --- Comunicacao e equipe -------------------------------------------------------
  /** EVO: POST /api/v1/members/push */
  sendPush(idMember: number, message: string): Promise<void>;
  /** EVO: GET /api/v2/employees */
  listEmployees(): Promise<EvoEmployee[]>;
  /** EVO: POST /api/v1/webhook */
  registerWebhook(url: string, events: string[]): Promise<void>;
}

export type { EvoSaleItem };
