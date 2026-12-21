import { AppError } from "@cycle-club/shared";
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
  EvoSaleRequest,
  EvoScheduleSlot,
  EvoService,
  EvoSessionDetail,
  EvoSuspensionRequest,
  EvoUnavailableSpot,
  EvoVoucher,
  EvoWorkout,
} from "@cycle-club/shared";
import { env } from "../env.js";
import { prisma } from "../lib/prisma.js";
import { toZonedTime } from "date-fns-tz";
import { addSpDays, spDateTime, spStartOfToday, TZ } from "../lib/datetime.js";
import type {
  EvoClient,
  EvoCreateCartItem,
  EvoCreateMemberData,
  EvoCreateProspectData,
  EvoCreateVoucherData,
  EvoScheduleFilters,
} from "./evo-client.js";
import { TTL, TtlCache } from "./cache.js";
import {
  mapEvoActiveClient,
  mapEvoActivity,
  mapEvoAuthResult,
  mapEvoCart,
  mapEvoEmployee,
  mapEvoFitcoins,
  mapEvoFitnessAssessment,
  mapEvoMember,
  mapEvoMemberMembership,
  mapEvoMemberSession,
  mapEvoMembership,
  mapEvoNotRenewed,
  mapEvoPixQrCode,
  mapEvoProspect,
  mapEvoReceivable,
  mapEvoSale,
  mapEvoScheduleSlot,
  mapEvoService,
  mapEvoSessionDetail,
  mapEvoUnavailableSpot,
  mapEvoVoucher,
  mapEvoWorkout,
} from "./mappers.js";

/**
 * Quantas chamadas reais ao EVO já foram feitas hoje (fuso de São Paulo).
 * Usado pela trava de `HttpEvoClient` e pelo contador da área Dev da gestão
 * (EVO.md, Etapa 1) — o plano do cliente é gratuito e dividido com outras
 * 3 integrações, então estourar o limite afeta todo mundo, não só a gente.
 */
export async function chamadasEvoHoje(): Promise<number> {
  const inicioHoje = spStartOfToday();
  const inicioAmanha = addSpDays(inicioHoje, 1);
  return prisma.evoCallLog.count({ where: { createdAt: { gte: inicioHoje, lt: inicioAmanha } } });
}

/**
 * OPCAO-B.md item 8: a área Dev mostra o contador do dia **e do mês** — o
 * plano do cliente também tem um limite mensal (1.000/mês), separado do
 * diário (100/dia).
 */
export async function chamadasEvoNoMes(): Promise<number> {
  const agoraEmSp = toZonedTime(new Date(), TZ);
  const ano = agoraEmSp.getFullYear();
  const mes = agoraEmSp.getMonth() + 1; // 1-indexado, pro formato que spDateTime espera
  const inicioDoMes = spDateTime(ano, mes, 1);
  const inicioProximoMes = mes === 12 ? spDateTime(ano + 1, 1, 1) : spDateTime(ano, mes + 1, 1);
  return prisma.evoCallLog.count({ where: { createdAt: { gte: inicioDoMes, lt: inicioProximoMes } } });
}

/**
 * MELHORIAS.md Fase 7 item 3: distingue "o EVO recusou por falta de
 * permissão no token" de qualquer outro erro (rede, EVO fora do ar, dado
 * inválido) — pra mostrar um aviso claro e acionável na gestão em vez de
 * um erro genérico. Detecta pelo status HTTP (401/403, o sinal mais
 * universal de "token sem permissão para isso"), já que não sabemos o
 * formato exato da mensagem de erro do EVO para isso (nunca testado).
 *
 * `request()` sempre lança `AppError` com `statusCode: 502` (fixo, pra
 * toda falha do EVO virar "Bad Gateway" de forma uniforme) — o status
 * HTTP real que o EVO devolveu só aparece no texto da mensagem
 * (`"... (${method} ${path}): ${response.status} ${response.statusText} ..."`),
 * por isso o 401/403 é lido de lá, não de `err.statusCode`.
 */
function traduzirFaltaDePermissao(err: unknown, permissao: string, acao: string): Error {
  if (err instanceof AppError && /:\s*(401|403)\s/.test(err.message)) {
    return AppError.evoPermissaoFaltando(
      `O token do EVO não tem a permissão "${permissao}", necessária para ${acao}. Peça ao suporte do EVO para liberar essa permissão.`,
    );
  }
  return err instanceof Error ? err : new Error(String(err));
}

/**
 * Implementacao real do EvoClient: chama a API do EVO
 * (`https://evo-integracao-api.w12app.com.br`) com Basic Auth
 * (usuario = EVO_DNS, senha = EVO_SECRET_KEY).
 *
 * So e usada quando `EVO_MODE=live`. Sem `EVO_DNS`/`EVO_SECRET_KEY`
 * preenchidos, qualquer chamada falha com uma mensagem clara — nunca com
 * um erro confuso de rede.
 */
export class HttpEvoClient implements EvoClient {
  private cache = new TtlCache();

  private get baseUrl(): string {
    return env.EVO_BASE_URL.replace(/\/+$/, "");
  }

  private get authHeader(): string {
    if (!env.EVO_DNS || !env.EVO_SECRET_KEY) {
      throw new Error(
        "EVO_MODE=live mas EVO_DNS/EVO_SECRET_KEY nao estao preenchidos no .env. Preencha as credenciais do EVO antes de usar o modo live.",
      );
    }
    return `Basic ${Buffer.from(`${env.EVO_DNS}:${env.EVO_SECRET_KEY}`).toString("base64")}`;
  }

  private async request<T>(method: string, path: string, options: { query?: Record<string, string | number | undefined>; body?: unknown } = {}): Promise<T> {
    const usadas = await chamadasEvoHoje();
    if (usadas >= env.EVO_DAILY_LIMIT) {
      console.error(`[EVO] Limite diário de chamadas atingido (${usadas}/${env.EVO_DAILY_LIMIT}) — chamada bloqueada: ${method} ${path}`);
      throw AppError.limiteExcedido(
        `Limite diário de chamadas ao EVO atingido (${env.EVO_DAILY_LIMIT} por dia). Tente novamente amanhã.`,
      );
    }
    // Conta a chamada ANTES de disparar o fetch: uma chamada que chega ao
    // EVO e falha (rede, 4xx, 5xx) ainda consome a cota do plano deles.
    await prisma.evoCallLog.create({ data: { method, path } });

    const url = new URL(this.baseUrl + path);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const response = await fetch(url, {
      method,
      headers: {
        Authorization: this.authHeader,
        "Content-Type": "application/json",
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new AppError(
        "ERRO_INTERNO",
        `Falha ao chamar a API do EVO (${method} ${path}): ${response.status} ${response.statusText}. ${text}`.trim(),
        502,
      );
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  async authenticateMember(email: string, senha: string): Promise<EvoAuthResult | null> {
    try {
      const raw = await this.request<unknown>("POST", "/api/v1/members/auth", { body: { email, password: senha } });
      return mapEvoAuthResult(raw);
    } catch {
      return null;
    }
  }

  async resetPassword(email: string): Promise<void> {
    await this.request("GET", "/api/v1/members/resetPassword", { query: { email } });
  }

  async getMember(idMember: number): Promise<EvoMember | null> {
    return this.cache.wrap(`member:${idMember}`, TTL.MEMBER_MS, async () => {
      try {
        const raw = await this.request<unknown>("GET", `/api/v2/members/${idMember}`);
        return mapEvoMember(raw);
      } catch {
        return null;
      }
    });
  }

  async listMembers(): Promise<EvoMember[]> {
    return this.cache.wrap("members:all", TTL.MEMBER_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v2/members");
      return raw.map(mapEvoMember);
    });
  }

  /**
   * OPCAO-B.md, item 2 — cadastro local: busca por CPF/e-mail pra vincular
   * em vez de duplicar. Só leitura (permissão "Cliente – Consulta", que já
   * temos). TODO: confirmar se a API aceita `document`/`email` como filtro
   * direto em `/api/v2/members` (não testado contra o EVO real ainda —
   * ver bloqueio de permissão em DECISIONS.md/PROGRESS-EVO.md para o porquê
   * de não ter sido testado).
   */
  async findMemberByDocument(cpf: string | undefined, email: string | undefined): Promise<EvoMember | null> {
    try {
      const raw = await this.request<unknown[]>("GET", "/api/v2/members", { query: { document: cpf, email } });
      const [first] = raw;
      return first ? mapEvoMember(first) : null;
    } catch {
      return null;
    }
  }

  /**
   * OPCAO-B.md, item 2 / MELHORIAS.md Fase 7 item 3 — cria o aluno no EVO
   * quando não foi encontrado por CPF/e-mail. O token atual só tem a
   * permissão "Cliente – Consulta" (confirmado na Etapa 2 do EVO.md), nunca
   * "Cliente – Edição" — então esta chamada **vai falhar hoje**, de
   * propósito deixamos ela pronta e tentando de verdade (em vez de recusar
   * sem tentar): assim que o Gustavo conseguir a permissão com o suporte
   * do EVO, o cadastro de aluno novo em `EVO_MODE=live` passa a funcionar
   * sem precisar de outro deploy.
   *
   * // TODO: conferir contra o EVO real (nunca testado) — o corpo abaixo é
   * um palpite a partir dos nomes de campo que `mappers.ts` já usa pra ler
   * o GET de membro (`document`, `cellphone`), e o endpoint é um palpite
   * simétrico ao GET (`/api/v2/members`). Se o formato real for diferente,
   * `detectaFaltaDePermissao` abaixo ainda reconhece a falta de permissão
   * independente do corpo da resposta, pelo status HTTP.
   */
  async createMember(data: EvoCreateMemberData): Promise<EvoMember> {
    try {
      const raw = await this.request<unknown>("POST", "/api/v2/members", {
        body: { name: data.name, email: data.email, document: data.cpf, cellphone: data.phone, birthDate: data.birthDate },
      });
      return mapEvoMember(raw);
    } catch (err) {
      throw traduzirFaltaDePermissao(err, "Cliente – Edição", "criar um aluno novo direto no EVO");
    }
  }

  async listActivities(): Promise<EvoActivity[]> {
    return this.cache.wrap("activities:all", TTL.CATALOG_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v1/activities");
      return raw.map(mapEvoActivity);
    });
  }

  async getSchedule(filtros: EvoScheduleFilters): Promise<EvoScheduleSlot[]> {
    const key = `schedule:${filtros.date ?? "*"}:${filtros.idActivity ?? "*"}:${filtros.idTeacher ?? "*"}`;
    return this.cache.wrap(key, TTL.SCHEDULE_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v1/activities/schedule", {
        query: { date: filtros.date, idActivity: filtros.idActivity, idTeacher: filtros.idTeacher },
      });
      return raw.map(mapEvoScheduleSlot);
    });
  }

  async getSessionDetail(idConfiguration: number, date: string): Promise<EvoSessionDetail | null> {
    return this.cache.wrap(`session-detail:${idConfiguration}:${date}`, TTL.SCHEDULE_MS, async () => {
      try {
        const raw = await this.request<unknown>("GET", "/api/v1/activities/schedule/detail", { query: { idConfiguration, date } });
        return mapEvoSessionDetail(raw);
      } catch {
        return null;
      }
    });
  }

  async listUnavailableSpots(idConfiguration: number, date: string): Promise<EvoUnavailableSpot[]> {
    // Mapa da sala e consultado a cada clique do aluno escolhendo bike — sem
    // cache aqui, bateriamos no EVO a cada clique (o que o EVO.md proibe
    // explicitamente). Mesmo TTL/cadencia da agenda (15 min).
    return this.cache.wrap(`unavailable:${idConfiguration}:${date}`, TTL.SCHEDULE_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v1/activities/list-unavailable-spots", { query: { idConfiguration, date } });
      return raw.map(mapEvoUnavailableSpot);
    });
  }

  async book(idConfiguration: number, date: string, slotNumber: number | undefined, idMember: number): Promise<EvoBookingResult> {
    const raw = await this.request<{ idBooking: number | string }>("POST", "/api/v2/activities/booking", {
      body: { idConfiguration, date, slotNumber, idMember },
    });
    this.cache.invalidate(`schedule:`);
    this.cache.invalidate(`session-detail:${idConfiguration}`);
    this.cache.invalidate(`unavailable:${idConfiguration}`);
    return { idBooking: String(raw.idBooking) };
  }

  async cancelBooking(idBooking: string, idMember: number): Promise<void> {
    await this.request("DELETE", "/api/v2/activities/booking", { query: { idBooking, idMember } });
    this.cache.invalidate("schedule:");
    this.cache.invalidate("session-detail:");
    this.cache.invalidate("unavailable:");
  }

  async setAttendance(idBooking: string, status: 0 | 1 | 2): Promise<void> {
    await this.request("POST", "/api/v2/activities/booking/change-status", { body: { idBooking, status } });
    this.cache.invalidate("session-detail:");
  }

  async getMemberSessions(idMember: number): Promise<EvoMemberSession[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v2/activities/member/sessions", { query: { idMember } });
    return raw.map(mapEvoMemberSession);
  }

  async createExperimentalClass(data: EvoExperimentalClassRequest): Promise<{ idProspect: string; idBooking: string }> {
    const raw = await this.request<{ idProspect: number | string; idBooking: number | string }>(
      "POST",
      "/api/v1/activities/schedule/experimental-class",
      { body: data },
    );
    return { idProspect: String(raw.idProspect), idBooking: String(raw.idBooking) };
  }

  async updateSchedule(): Promise<void> {
    // TODO: ver EvoClient.updateSchedule (mock-evo-client.ts) e DECISIONS.md
    // — nao ha confirmacao de que o EVO expoe este recurso.
    throw new Error("EvoClient.updateSchedule nao e suportado pela API do EVO (TODO: confirmar endpoint).");
  }

  async createProspect(data: EvoCreateProspectData): Promise<EvoProspect> {
    const raw = await this.request<unknown>("POST", "/api/v1/prospects", { body: data });
    return mapEvoProspect(raw);
  }

  async listProspects(): Promise<EvoProspect[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v1/prospects");
    return raw.map(mapEvoProspect);
  }

  async listMemberships(): Promise<EvoMembership[]> {
    return this.cache.wrap("memberships:all", TTL.CATALOG_MS, async () => {
      // Confirmado em EVO.md Etapa 3 (chamada real): /api/v3/membership NÃO
      // devolve um array na raiz — devolve um envelope com `list` (e também
      // `lista`, `qtde`, `ids`, etc., que não usamos).
      const raw = await this.request<{ list: unknown[] }>("GET", "/api/v3/membership");
      return raw.list.map(mapEvoMembership);
    });
  }

  async getMemberMemberships(idMember: number): Promise<EvoMemberMembership[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v3/membermembership", { query: { idMember } });
    return raw.map(mapEvoMemberMembership);
  }

  async requestSuspension(data: EvoSuspensionRequest): Promise<void> {
    await this.request("POST", "/api/v1/membermembership/suspension", { body: data });
  }

  /**
   * PLANOS.md item 2: reaproveita a mesma chamada de `getMemberMemberships`
   * (sem gastar uma chamada extra ao EVO) — tem contrato Overall ativo se
   * existir algum contrato ativo que NAO e um dos nossos planos "CC ..."
   * do Cycle Club (cujo `idMembership` esta em `Product.evoMembershipId`).
   */
  async temContratoOverallAtivo(idMember: number): Promise<boolean> {
    const [contratos, produtosCycleClub] = await Promise.all([
      this.getMemberMemberships(idMember),
      prisma.product.findMany({ where: { evoMembershipId: { not: null } }, select: { evoMembershipId: true } }),
    ]);
    const idsCycleClub = new Set(produtosCycleClub.map((p) => p.evoMembershipId));
    return contratos.some((c) => c.active && !idsCycleClub.has(c.idMembership));
  }

  async listServices(): Promise<EvoService[]> {
    return this.cache.wrap("services:all", TTL.CATALOG_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v1/service");
      return raw.map(mapEvoService);
    });
  }

  async createSale(data: EvoSaleRequest): Promise<EvoSale> {
    const raw = await this.request<unknown>("POST", "/api/v2/sales", { body: data });
    return mapEvoSale(raw);
  }

  async listSales(idMember?: number): Promise<EvoSale[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v2/sales", { query: { idMember } });
    return raw.map(mapEvoSale);
  }

  async getCart(idCart: string): Promise<EvoCart | null> {
    try {
      const raw = await this.request<unknown>("GET", `/api/v1/carts/${idCart}`);
      return mapEvoCart(raw);
    } catch {
      return null;
    }
  }

  async createCart(idMember: number, items: EvoCreateCartItem[]): Promise<EvoCart> {
    const raw = await this.request<unknown>("POST", "/api/v1/carts", { body: { idMember, items } });
    return mapEvoCart(raw);
  }

  async forfeitCart(idCart: string): Promise<void> {
    await this.request("POST", `/api/v1/carts/${idCart}/forfeit`, {});
  }

  async getPixQrCode(idSale: string): Promise<EvoPixQrCode> {
    const raw = await this.request<unknown>("GET", "/api/v1/pix/qr-code", { query: { idSale } });
    return mapEvoPixQrCode(raw);
  }

  async verifyVoucher(code: string): Promise<EvoVoucher | null> {
    try {
      const raw = await this.request<unknown>("POST", "/api/v1/voucher/voucher-verify", { body: { code } });
      return mapEvoVoucher(raw);
    } catch {
      return null;
    }
  }

  async createVoucher(data: EvoCreateVoucherData): Promise<EvoVoucher> {
    const raw = await this.request<unknown>("POST", "/api/v2/voucher", { body: data });
    return mapEvoVoucher(raw);
  }

  async getReceivables(idMember?: number): Promise<EvoReceivable[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v1/receivables", { query: { idMember } });
    return raw.map(mapEvoReceivable);
  }

  async getDebtors(): Promise<EvoReceivable[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v1/receivables/debtors");
    return raw.map(mapEvoReceivable);
  }

  async getActiveClients(): Promise<EvoActiveClient[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v2/management/activeclients");
    return raw.map(mapEvoActiveClient);
  }

  async getNotRenewed(): Promise<EvoNotRenewed[]> {
    const raw = await this.request<unknown[]>("GET", "/api/v2/management/not-renewed");
    return raw.map(mapEvoNotRenewed);
  }

  async getFitcoins(idMember: number): Promise<EvoFitcoins> {
    const raw = await this.request<unknown>("GET", "/api/v1/members/fitcoins", { query: { idMember } });
    return mapEvoFitcoins(raw);
  }

  async addFitcoins(idMember: number, amount: number): Promise<EvoFitcoins> {
    const raw = await this.request<unknown>("PUT", "/api/v1/members/fitcoins", { body: { idMember, amount } });
    return mapEvoFitcoins(raw);
  }

  async getFitnessAssessments(idMember: number): Promise<EvoFitnessAssessment[]> {
    return this.cache.wrap(`fitness:${idMember}`, TTL.MEMBER_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v2/fitness-assessment", { query: { idMember } });
      return raw.map(mapEvoFitnessAssessment);
    });
  }

  async getWorkouts(idMember: number): Promise<EvoWorkout[]> {
    return this.cache.wrap(`workouts:${idMember}`, TTL.MEMBER_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v2/workout/default-client-workout", { query: { idMember } });
      return raw.map(mapEvoWorkout);
    });
  }

  async sendPush(idMember: number, message: string): Promise<void> {
    await this.request("POST", "/api/v1/members/push", { body: { idMember, message } });
  }

  async listEmployees(): Promise<EvoEmployee[]> {
    return this.cache.wrap("employees:all", TTL.CATALOG_MS, async () => {
      const raw = await this.request<unknown[]>("GET", "/api/v2/employees");
      return raw.map(mapEvoEmployee);
    });
  }

  /**
   * SEGURANCA.md item A9: `url` deve incluir `?secret=<EVO_WEBHOOK_SECRET>`
   * (ex.: `${APP_URL}/webhooks/evo?secret=...`) — a rota recusa qualquer
   * chamada sem esse segredo batendo. Sem isso, não teria como distinguir
   * uma chamada real do EVO de qualquer um forjando "venda paga" na internet.
   */
  async registerWebhook(url: string, events: string[]): Promise<void> {
    await this.request("POST", "/api/v1/webhook", { body: { url, events } });
  }
}
