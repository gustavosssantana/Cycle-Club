import { randomUUID } from "node:crypto";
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
import { AppError } from "@cycle-club/shared";
import { prisma } from "../lib/prisma.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { addSpDays, parseSpDateAndTime, toSpDateString, toSpTimeString } from "../lib/datetime.js";
import { ACTIVE_BOOKING_STATUSES } from "../lib/booking-status.js";
import { registrarVagaDeFundadorSeAplicavel } from "../modules/checkout/founder-slots.service.js";
import type {
  EvoClient,
  EvoCreateCartItem,
  EvoCreateMemberData,
  EvoCreateProspectData,
  EvoCreateVoucherData,
  EvoScheduleFilters,
} from "./evo-client.js";

/**
 * Implementacao "de mentira" do EvoClient: tudo roda contra o NOSSO banco
 * (Prisma), que faz o papel do EVO. E a implementacao que roda hoje
 * (`EVO_MODE=mock`). Nenhuma chamada de rede acontece aqui.
 *
 * Como so existe 1 unidade hoje, metodos que precisariam de um `unitId`
 * (ex.: createVoucher) usam a primeira unidade cadastrada.
 */

/**
 * So para simular, em `EVO_MODE=mock`, alunos que já existem no EVO mas
 * nunca fizeram conta no nosso site (ver `findMemberByDocument` abaixo).
 * Dados fictícios, não correspondem a ninguém real.
 */
const EVO_DIRECTORY_MOCK = [
  { idMember: 900_001, name: "Roberta Lima", email: "roberta.lima@example.com", cpf: "111.222.333-44", phone: "11988887777", birthDate: "1988-05-12" },
  { idMember: 900_002, name: "Felipe Souza", email: "felipe.souza@example.com", cpf: "222.333.444-55", phone: "11977776666", birthDate: "1992-09-30" },
  { idMember: 900_003, name: "Juliana Alves", email: "juliana.alves@example.com", cpf: "333.444.555-66", phone: "11966665555", birthDate: "1995-02-18" },
];
export class MockEvoClient implements EvoClient {
  private async getUnitId(): Promise<string> {
    const unit = await prisma.unit.findFirstOrThrow();
    return unit.id;
  }

  // --- Autenticacao do aluno -----------------------------------------------
  async authenticateMember(email: string, senha: string): Promise<EvoAuthResult | null> {
    const member = await prisma.member.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!member || !member.active) return null;
    const ok = await verifyPassword(senha, member.passwordHash);
    if (!ok) return null;
    return { idMember: member.evoMemberId, name: member.name, email: member.email, token: randomUUID() };
  }

  async resetPassword(email: string): Promise<void> {
    const member = await prisma.member.findUnique({ where: { email: email.toLowerCase().trim() } });
    if (!member) return; // nao revela se o e-mail existe

    const tempPassword = `Cc${Math.floor(100000 + Math.random() * 900000)}`;
    await prisma.member.update({
      where: { id: member.id },
      data: { passwordHash: await hashPassword(tempPassword) },
    });

    // Em producao, e o EVO quem dispara este e-mail. No mock, simulamos
    // escrevendo direto na Caixa de e-mails (dev) para o fluxo ficar
    // testavel de ponta a ponta sem depender do Mailer (que e para os
    // e-mails transacionais DA NOSSA plataforma, nao do EVO).
    await prisma.emailMessage.create({
      data: {
        toEmail: member.email,
        toName: member.name,
        fromEmail: "evo@w12app.com.br",
        subject: "Redefinição de senha",
        bodyHtml: `<p>Olá ${member.name},</p><p>Sua nova senha temporária é <strong>${tempPassword}</strong>. Troque-a assim que entrar.</p>`,
        template: "REDEFINIR_SENHA",
      },
    });
  }

  // --- Alunos ---------------------------------------------------------------
  async getMember(idMember: number): Promise<EvoMember | null> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    return member ? memberToEvo(member) : null;
  }

  async listMembers(): Promise<EvoMember[]> {
    const members = await prisma.member.findMany({ orderBy: { name: "asc" } });
    return members.map(memberToEvo);
  }

  /**
   * OPCAO-B.md item 2: no mock, a nossa tabela `Member` já representa "o
   * aluno que existe no EVO" (não há uma base separada simulando o EVO) —
   * então, pra ter como testar de verdade o caminho "já existe no EVO,
   * vincula" do cadastro, `EVO_DIRECTORY_MOCK` simula um punhado de
   * pessoas que o EVO conhece mas que ainda **não** têm conta no nosso
   * site (não existem na tabela `Member`). Qualquer CPF/e-mail fora dessa
   * lista cai no caminho "não existe, cria no EVO" — que é o caminho mais
   * comum ao testar o cadastro manualmente com dados novos.
   */
  async findMemberByDocument(cpf: string | undefined, email: string | undefined): Promise<EvoMember | null> {
    const found = EVO_DIRECTORY_MOCK.find(
      (m) => (cpf && m.cpf === cpf) || (email && m.email.toLowerCase() === email.toLowerCase()),
    );
    if (!found) return null;
    return { idMember: found.idMember, name: found.name, email: found.email, cpf: found.cpf, phone: found.phone, birthDate: found.birthDate, active: true, branchId: 1 };
  }

  async createMember(data: EvoCreateMemberData): Promise<EvoMember> {
    // So "cria no EVO" de mentira: devolve um idMember novo e falso, sem
    // gravar nada (quem grava o cadastro de verdade é o `signup.service.ts`,
    // na nossa tabela `Member`).
    return {
      idMember: 800_000 + Math.floor(Math.random() * 100_000),
      name: data.name,
      email: data.email,
      cpf: data.cpf,
      phone: data.phone,
      birthDate: data.birthDate,
      active: true,
      branchId: 1,
    };
  }

  // --- Atividades e agenda ----------------------------------------------------
  async listActivities(): Promise<EvoActivity[]> {
    const activities = await prisma.activity.findMany();
    return activities.map((a) => ({ idActivity: a.evoActivityId, name: a.name, modality: a.modality, color: a.color ?? undefined }));
  }

  async getSchedule(filtros: EvoScheduleFilters): Promise<EvoScheduleSlot[]> {
    const where: Record<string, unknown> = {};
    if (filtros.date) {
      where.startsAt = { gte: parseSpDateAndTime(filtros.date, "00:00"), lt: addSpDays(parseSpDateAndTime(filtros.date, "00:00"), 1) };
    }
    if (filtros.idActivity) {
      where.activity = { evoActivityId: filtros.idActivity };
    }
    if (filtros.idTeacher) {
      where.teacher = { evoEmployeeId: filtros.idTeacher };
    }

    const sessions = await prisma.classSession.findMany({
      where,
      include: { activity: true, teacher: true, _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } } },
      orderBy: { startsAt: "asc" },
    });
    return sessions.map(sessionToScheduleSlot);
  }

  async getSessionDetail(idConfiguration: number, date: string): Promise<EvoSessionDetail | null> {
    const session = await prisma.classSession.findUnique({
      where: { evoConfigurationId: idConfiguration },
      include: {
        activity: true,
        teacher: true,
        bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } }, include: { member: true } },
      },
    });
    if (!session || toSpDateString(session.startsAt) !== date) return null;

    return {
      ...sessionToScheduleSlot({ ...session, _count: { bookings: session.bookings.length } }),
      bookings: session.bookings.map((b) => bookingToSummary(b)),
    };
  }

  async listUnavailableSpots(idConfiguration: number, date: string): Promise<EvoUnavailableSpot[]> {
    const session = await prisma.classSession.findUnique({
      where: { evoConfigurationId: idConfiguration },
      include: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES }, spotNumber: { not: null } } }, unit: true },
    });
    if (!session || toSpDateString(session.startsAt) !== date) return [];

    const maintenance = await prisma.roomSpot.findMany({ where: { unitId: session.unitId, inMaintenance: true } });
    const spots: EvoUnavailableSpot[] = maintenance.map((s) => ({ slotNumber: s.number, reason: "MANUTENCAO" as const }));
    for (const b of session.bookings) {
      if (b.spotNumber) spots.push({ slotNumber: b.spotNumber, reason: "OCUPADA" });
    }
    return spots;
  }

  async book(idConfiguration: number, date: string, slotNumber: number | undefined, idMember: number): Promise<EvoBookingResult> {
    const session = await prisma.classSession.findUnique({ where: { evoConfigurationId: idConfiguration } });
    if (!session || toSpDateString(session.startsAt) !== date) throw AppError.naoEncontrado("Aula não encontrada.");

    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) throw AppError.naoEncontrado("Aluno não encontrado.");

    if (slotNumber) {
      const spot = await prisma.roomSpot.findUnique({ where: { unitId_number: { unitId: session.unitId, number: slotNumber } } });
      if (spot?.isProfessorSpot) throw AppError.regraNegocio("Essa é a bike do professor — não pode ser reservada.");
      if (spot?.inMaintenance) throw AppError.regraNegocio("Essa bike está em manutenção.");
      const taken = await prisma.booking.findFirst({
        where: { sessionId: session.id, spotNumber: slotNumber, status: { in: ACTIVE_BOOKING_STATUSES } },
      });
      if (taken) throw AppError.conflito("Essa bike já está reservada para esta aula.");
    }

    const occupied = await prisma.booking.count({ where: { sessionId: session.id, status: { in: ACTIVE_BOOKING_STATUSES } } });
    if (occupied >= session.capacity) throw AppError.regraNegocio("Esta aula está lotada.");

    const booking = await prisma.booking.create({
      data: { sessionId: session.id, memberId: member.id, spotNumber: slotNumber, status: "RESERVADA", source: "NORMAL" },
    });
    return { idBooking: booking.id };
  }

  async cancelBooking(idBooking: string, idMember: number): Promise<void> {
    const booking = await prisma.booking.findUnique({ where: { id: idBooking }, include: { member: true } });
    if (!booking || booking.member?.evoMemberId !== idMember) throw AppError.naoEncontrado("Reserva não encontrada.");
    await prisma.booking.update({
      where: { id: idBooking },
      data: { status: "CANCELADA", cancelledAt: new Date(), cancelReason: "Cancelado pelo aluno." },
    });
  }

  async setAttendance(idBooking: string, status: 0 | 1 | 2): Promise<void> {
    const mapped = status === 0 ? "PRESENTE" : status === 1 ? "FALTA" : "FALTA_JUSTIFICADA";
    await prisma.booking.update({ where: { id: idBooking }, data: { status: mapped, attendanceSetAt: new Date() } });
  }

  async getMemberSessions(idMember: number): Promise<EvoMemberSession[]> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) return [];
    const bookings = await prisma.booking.findMany({
      where: { memberId: member.id },
      include: { session: { include: { activity: true, teacher: true } } },
      orderBy: { session: { startsAt: "desc" } },
    });
    return bookings.map((b) => ({
      idBooking: b.id,
      idActivity: b.session.activity.evoActivityId,
      activityName: b.session.activity.name,
      date: toSpDateString(b.session.startsAt),
      startTime: toSpTimeString(b.session.startsAt),
      status: evoBookingStatus(b.status),
      teacherName: b.session.teacher.name,
    }));
  }

  async createExperimentalClass(data: EvoExperimentalClassRequest): Promise<{ idProspect: string; idBooking: string }> {
    const session = await prisma.classSession.findUnique({ where: { evoConfigurationId: data.idConfiguration } });
    if (!session || toSpDateString(session.startsAt) !== data.date) throw AppError.naoEncontrado("Aula não encontrada.");

    const occupied = await prisma.booking.count({ where: { sessionId: session.id, status: { in: ACTIVE_BOOKING_STATUSES } } });
    if (occupied >= session.capacity) throw AppError.regraNegocio("Esta aula está lotada.");

    const prospect = await prisma.prospect.create({
      data: { unitId: session.unitId, name: data.name, email: data.email, phone: data.phone, origin: "EXPERIMENTAL" },
    });
    const booking = await prisma.booking.create({
      data: {
        sessionId: session.id,
        guestName: data.name,
        guestEmail: data.email,
        guestPhone: data.phone,
        status: "RESERVADA",
        source: "EXPERIMENTAL",
      },
    });
    return { idProspect: prospect.id, idBooking: booking.id };
  }

  async updateSchedule(): Promise<void> {
    // TODO: o EVO pode nao ter um endpoint equivalente a troca de horario de
    // uma aula pelo professor. Por isso a regra de negocio desse recurso
    // (secao 6.2.4 do CLAUDE.md) vive inteiramente na nossa tabela
    // `ScheduleAdjustment` (ver apps/api/src/modules/professor) e NUNCA
    // chama este metodo. Ele existe so para documentar a lacuna — ver
    // DECISIONS.md. Se for chamado, e um bug no nosso codigo.
    throw new Error("EvoClient.updateSchedule nao e suportado — use a tabela ScheduleAdjustment.");
  }

  // --- Prospeccao -------------------------------------------------------------
  async createProspect(data: EvoCreateProspectData): Promise<EvoProspect> {
    const unitId = await this.getUnitId();
    const prospect = await prisma.prospect.create({
      data: { unitId, name: data.name, email: data.email, phone: data.phone, origin: data.origin ?? "MANUAL" },
    });
    return prospectToEvo(prospect);
  }

  async listProspects(): Promise<EvoProspect[]> {
    const prospects = await prisma.prospect.findMany({ orderBy: { createdAt: "desc" } });
    return prospects.map(prospectToEvo);
  }

  // --- Planos e pacotes --------------------------------------------------------
  async listMemberships(): Promise<EvoMembership[]> {
    const products = await prisma.product.findMany({ where: { type: { in: ["PACOTE_CREDITO", "PLANO_MENSAL"] }, active: true } });
    return products.map((p) => ({
      idMembership: p.evoMembershipId ?? 0,
      name: p.name,
      type: p.type as "PACOTE_CREDITO" | "PLANO_MENSAL",
      credits: p.credits,
      durationDays: p.durationDays ?? 30,
      price: p.priceCents / 100,
    }));
  }

  async getMemberMemberships(idMember: number): Promise<EvoMemberMembership[]> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) return [];
    const memberships = await prisma.memberMembership.findMany({ where: { memberId: member.id }, include: { product: true } });
    return memberships.map((mm) => ({
      idMemberMembership: mm.id,
      idMembership: mm.product.evoMembershipId ?? 0,
      idMember,
      startDate: toSpDateString(mm.startDate),
      endDate: toSpDateString(mm.endDate),
      creditsRemaining: mm.creditsRemaining,
      active: mm.active,
    }));
  }

  /**
   * Mock: nao temos contratos "Overall" de verdade (so os nossos planos
   * "CC ..." do Cycle Club), entao simula de forma deterministica pra dar
   * pra testar os dois casos (aceita e recusa) sem precisar mexer em dados
   * — ~80% dos alunos "tem" contrato Overall ativo.
   */
  async temContratoOverallAtivo(idMember: number): Promise<boolean> {
    return idMember % 5 !== 0;
  }

  async requestSuspension(data: EvoSuspensionRequest): Promise<void> {
    await prisma.suspensionRequest.create({
      data: {
        memberMembershipId: data.idMemberMembership,
        startDate: parseSpDateAndTime(data.startDate, "00:00"),
        endDate: parseSpDateAndTime(data.endDate, "00:00"),
        reason: data.reason,
      },
    });
  }

  // --- Servicos, vendas e carrinho ----------------------------------------------
  async listServices(): Promise<EvoService[]> {
    // Nenhum produto adicional (fora pacotes/planos/eventos) foi pedido
    // nesta rodada — ver DECISIONS.md ("EvoService fica vazio no mock").
    return [];
  }

  async createSale(data: EvoSaleRequest): Promise<EvoSale> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: data.idMember } });
    if (!member) throw AppError.naoEncontrado("Aluno não encontrado.");

    const resolvedItems: Array<{ productId: string; quantity: number; unitPriceCents: number }> = [];
    for (const item of data.items) {
      if (!item.idMembership) throw AppError.regraNegocio("Item de venda sem produto reconhecido (idService não suportado no mock).");
      const product = await prisma.product.findFirst({ where: { evoMembershipId: item.idMembership } });
      if (!product) throw AppError.naoEncontrado("Produto não encontrado.");
      resolvedItems.push({ productId: product.id, quantity: item.quantity, unitPriceCents: Math.round(item.unitPrice * 100) });
    }

    let couponId: string | null = null;
    let totalCents = resolvedItems.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
    if (data.voucherCode) {
      const coupon = await findValidCoupon(data.voucherCode);
      if (!coupon) throw AppError.regraNegocio("Cupom inválido, expirado ou já utilizado.");
      // SEGURANCA.md item A10: entre o `findValidCoupon` (SELECT) e o
      // `usedCount: increment` de antes (que só rodava DEPOIS da venda
      // criada) havia uma janela real — duas compras concorrentes com o
      // mesmo cupom de uso único podiam passar as duas pelo SELECT e as
      // duas incrementarem, estourando o `maxUses`. Reserva o uso de forma
      // atômica (e ANTES de criar a venda) — só uma das duas corridas
      // consegue a linha afetada.
      const reserva = await prisma.coupon.updateMany({
        where: { id: coupon.id, usedCount: { lt: coupon.maxUses } },
        data: { usedCount: { increment: 1 } },
      });
      if (reserva.count === 0) throw AppError.regraNegocio("Cupom inválido, expirado ou já utilizado.");
      couponId = coupon.id;
      totalCents = applyCoupon(totalCents, coupon);
    }

    const isPaidInstantly = data.paymentMethod !== "PIX";
    const now = new Date();
    const sale = await prisma.sale.create({
      data: {
        memberId: member.id,
        totalCents,
        paymentMethod: data.paymentMethod,
        status: isPaidInstantly ? "PAGO" : "PENDENTE",
        couponId,
        paidAt: isPaidInstantly ? now : null,
        pixCopyPaste: !isPaidInstantly ? fakePixCopyPaste() : null,
        pixExpiresAt: !isPaidInstantly ? new Date(now.getTime() + 30 * 60_000) : null,
        // OPCAO-B.md item 5: confirmação de Pix por consulta com intervalo
        // crescente (sem webhook do EVO ainda) — primeira tentativa em 1 min.
        nextPollAt: !isPaidInstantly ? new Date(now.getTime() + 60_000) : null,
        items: { create: resolvedItems },
      },
    });

    if (isPaidInstantly) {
      await createMembershipsForSale(sale.id, member.id, resolvedItems, now);
    }
    await prisma.receivable.create({
      data: {
        memberId: member.id,
        saleId: sale.id,
        amountCents: totalCents,
        dueDate: isPaidInstantly ? now : new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000),
        status: isPaidInstantly ? "PAGO" : "PENDENTE",
        paidAt: isPaidInstantly ? now : null,
      },
    });

    return saleToEvo(sale);
  }

  async listSales(idMember?: number): Promise<EvoSale[]> {
    const where = idMember ? { member: { evoMemberId: idMember } } : {};
    const sales = await prisma.sale.findMany({ where, orderBy: { createdAt: "desc" } });
    return sales.map(saleToEvo);
  }

  async getCart(idCart: string): Promise<EvoCart | null> {
    const cart = await prisma.cart.findUnique({ where: { id: idCart }, include: { items: { include: { product: true } }, member: true } });
    return cart ? cartToEvo(cart) : null;
  }

  async createCart(idMember: number, items: EvoCreateCartItem[]): Promise<EvoCart> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) throw AppError.naoEncontrado("Aluno não encontrado.");

    const itemsData = [];
    for (const item of items) {
      if (!item.idMembership) continue;
      const product = await prisma.product.findFirst({ where: { evoMembershipId: item.idMembership } });
      if (!product) continue;
      itemsData.push({ productId: product.id, quantity: item.quantity, unitPriceCents: product.priceCents });
    }

    const cart = await prisma.cart.create({
      data: { memberId: member.id, status: "ABERTO", items: { create: itemsData } },
      include: { items: { include: { product: true } }, member: true },
    });
    return cartToEvo(cart);
  }

  async forfeitCart(idCart: string): Promise<void> {
    await prisma.cart.update({ where: { id: idCart }, data: { status: "ABANDONADO" } });
  }

  async getPixQrCode(idSale: string): Promise<EvoPixQrCode> {
    const sale = await prisma.sale.findUnique({ where: { id: idSale } });
    if (!sale) throw AppError.naoEncontrado("Venda não encontrada.");
    return {
      qrCodeBase64: fakeQrCodeBase64(),
      copyPaste: sale.pixCopyPaste ?? fakePixCopyPaste(),
      expiresAt: (sale.pixExpiresAt ?? new Date(Date.now() + 30 * 60_000)).toISOString(),
    };
  }

  // --- Cupons ------------------------------------------------------------------
  async verifyVoucher(code: string): Promise<EvoVoucher | null> {
    const coupon = await findValidCoupon(code);
    return coupon ? couponToEvo(coupon) : null;
  }

  async createVoucher(data: EvoCreateVoucherData): Promise<EvoVoucher> {
    const unitId = await this.getUnitId();
    const coupon = await prisma.coupon.create({
      data: {
        unitId,
        code: data.code.toUpperCase(),
        type: data.type,
        value: data.value,
        validUntil: parseSpDateAndTime(data.validUntil, "23:59"),
        maxUses: data.maxUses,
      },
    });
    return couponToEvo(coupon);
  }

  // --- Financeiro ---------------------------------------------------------------
  async getReceivables(idMember?: number): Promise<EvoReceivable[]> {
    const where = idMember ? { member: { evoMemberId: idMember } } : {};
    const receivables = await prisma.receivable.findMany({ where, include: { member: true }, orderBy: { dueDate: "desc" } });
    return receivables.map(receivableToEvo);
  }

  async getDebtors(): Promise<EvoReceivable[]> {
    const receivables = await prisma.receivable.findMany({
      where: { status: { in: ["PENDENTE", "ATRASADO"] } },
      include: { member: true },
      orderBy: { dueDate: "asc" },
    });
    return receivables.map(receivableToEvo);
  }

  async getActiveClients(): Promise<EvoActiveClient[]> {
    const memberships = await prisma.memberMembership.findMany({
      where: { active: true, endDate: { gte: new Date() } },
      include: { member: true, product: true },
      distinct: ["memberId"],
    });
    return memberships.map((mm) => ({ idMember: mm.member.evoMemberId, name: mm.member.name, membershipName: mm.product.name }));
  }

  async getNotRenewed(): Promise<EvoNotRenewed[]> {
    const today = new Date();
    const members = await prisma.member.findMany({
      where: {
        memberships: { some: { endDate: { lt: today } }, none: { active: true, endDate: { gte: today } } },
      },
      include: { memberships: { orderBy: { endDate: "desc" }, take: 1 } },
    });
    return members
      .filter((m) => m.memberships.length > 0)
      .map((m) => ({ idMember: m.evoMemberId, name: m.name, endedAt: toSpDateString(m.memberships[0].endDate) }));
  }

  // --- Fitcoins, avaliacao fisica e treino ----------------------------------------
  async getFitcoins(idMember: number): Promise<EvoFitcoins> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    return { idMember, balance: member?.fitcoinsBalance ?? 0 };
  }

  async addFitcoins(idMember: number, amount: number): Promise<EvoFitcoins> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) throw AppError.naoEncontrado("Aluno não encontrado.");
    const updated = await prisma.member.update({ where: { id: member.id }, data: { fitcoinsBalance: { increment: amount } } });
    await prisma.fitcoinsLedger.create({
      data: { memberId: member.id, delta: amount, reason: amount >= 0 ? "AULA_PRESENCA" : "RESGATE_CUPOM" },
    });
    return { idMember, balance: updated.fitcoinsBalance };
  }

  async getFitnessAssessments(idMember: number): Promise<EvoFitnessAssessment[]> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) return [];
    const assessments = await prisma.fitnessAssessment.findMany({ where: { memberId: member.id }, orderBy: { date: "desc" } });
    return assessments.map((a) => ({
      idAssessment: a.id,
      idMember,
      date: toSpDateString(a.date),
      weightKg: a.weightKg,
      bodyFatPercent: a.bodyFatPercent ?? undefined,
      muscleMassKg: a.muscleMassKg ?? undefined,
      notes: a.notes ?? undefined,
    }));
  }

  async getWorkouts(idMember: number): Promise<EvoWorkout[]> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) return [];
    const workouts = await prisma.workout.findMany({ where: { memberId: member.id } });
    return workouts.map((w) => ({
      idWorkout: w.id,
      idMember,
      name: w.name,
      validUntil: toSpDateString(w.validUntil),
      exercises: JSON.parse(w.exercises),
    }));
  }

  // --- Comunicacao e equipe -------------------------------------------------------
  async sendPush(idMember: number, message: string): Promise<void> {
    const member = await prisma.member.findUnique({ where: { evoMemberId: idMember } });
    if (!member) return;
    await prisma.pushLog.create({ data: { memberId: member.id, message, reason: "GERAL" } });
  }

  async listEmployees(): Promise<EvoEmployee[]> {
    const staff = await prisma.staffUser.findMany({ where: { active: true } });
    return staff.map((s) => ({ idEmployee: s.evoEmployeeId, name: s.name, email: s.email, role: s.role }));
  }

  async registerWebhook(url: string, events: string[]): Promise<void> {
    // Mock: nao ha EVO de verdade para registrar. Em dev, use o simulador
    // de webhooks na gestao para disparar eventos manualmente.
    console.log(`[MockEvoClient] registerWebhook ignorado (mock): ${url} — eventos: ${events.join(", ")}`);
  }
}

// ---------------------------------------------------------------------------
// Conversao Prisma -> tipos EVO (uso interno deste arquivo)
// ---------------------------------------------------------------------------

function evoBookingStatus(status: string): "RESERVADA" | "CANCELADA" | "PRESENTE" | "FALTA" | "FALTA_JUSTIFICADA" {
  if (status === "LISTA_ESPERA") return "RESERVADA";
  return status as "RESERVADA" | "CANCELADA" | "PRESENTE" | "FALTA" | "FALTA_JUSTIFICADA";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function memberToEvo(member: any): EvoMember {
  return {
    idMember: member.evoMemberId,
    name: member.name,
    email: member.email,
    cpf: member.cpf ?? undefined,
    phone: member.phone ?? undefined,
    birthDate: toSpDateString(member.birthDate),
    photoUrl: member.photoUrl,
    active: member.active,
    branchId: 1,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sessionToScheduleSlot(session: any): EvoScheduleSlot {
  const occupied = session._count?.bookings ?? 0;
  let status: EvoScheduleSlot["status"] = "ABERTA";
  if (session.status === "CANCELADA") status = "CANCELADA";
  else if (session.status === "FINALIZADA") status = "FINALIZADA";
  else if (occupied >= session.capacity) status = "LOTADA";

  return {
    idConfiguration: session.evoConfigurationId,
    idActivity: session.activity.evoActivityId,
    activityName: session.activity.name,
    date: toSpDateString(session.startsAt),
    startTime: toSpTimeString(session.startsAt),
    endTime: toSpTimeString(session.endsAt),
    teacherId: session.teacher.evoEmployeeId,
    teacherName: session.teacher.name,
    capacity: session.capacity,
    occupied,
    status,
    room: session.room ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function bookingToSummary(booking: any) {
  return {
    idBooking: booking.id,
    idMember: booking.member?.evoMemberId ?? 0,
    memberName: booking.member?.name ?? booking.guestName ?? "Convidado",
    slotNumber: booking.spotNumber,
    status: evoBookingStatus(booking.status),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function prospectToEvo(prospect: any): EvoProspect {
  return {
    idProspect: prospect.id,
    name: prospect.name,
    email: prospect.email,
    phone: prospect.phone,
    originBranch: 1,
    createdAt: prospect.createdAt.toISOString(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function saleToEvo(sale: any): EvoSale {
  return {
    idSale: sale.id,
    idMember: 0,
    total: sale.totalCents / 100,
    paymentMethod: sale.paymentMethod,
    status: sale.status === "EXPIRADO" ? "CANCELADO" : sale.status,
    createdAt: sale.createdAt.toISOString(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function cartToEvo(cart: any): EvoCart {
  return {
    idCart: cart.id,
    idMember: cart.member?.evoMemberId ?? 0,
    items: cart.items.map((i: { product: { evoMembershipId: number | null }; quantity: number; unitPriceCents: number }) => ({
      idMembership: i.product.evoMembershipId ?? undefined,
      quantity: i.quantity,
      unitPrice: i.unitPriceCents / 100,
    })),
    createdAt: cart.createdAt.toISOString(),
    status: cart.status,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function couponToEvo(coupon: any): EvoVoucher {
  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    validUntil: coupon.validUntil.toISOString(),
    maxUses: coupon.maxUses,
    used: coupon.usedCount,
    active: coupon.active,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function receivableToEvo(receivable: any): EvoReceivable {
  return {
    idReceivable: receivable.id,
    idMember: receivable.member.evoMemberId,
    memberName: receivable.member.name,
    amount: receivable.amountCents / 100,
    dueDate: toSpDateString(receivable.dueDate),
    status: receivable.status,
  };
}

async function findValidCoupon(code: string) {
  const now = new Date();
  const coupon = await prisma.coupon.findFirst({ where: { code: code.toUpperCase() } });
  if (!coupon || !coupon.active || coupon.validUntil < now || coupon.usedCount >= coupon.maxUses) return null;
  return coupon;
}

function applyCoupon(totalCents: number, coupon: { type: string; value: number }): number {
  if (coupon.type === "PERCENTUAL") return Math.max(0, Math.round(totalCents * (1 - coupon.value / 100)));
  return Math.max(0, totalCents - coupon.value);
}

async function createMembershipsForSale(
  saleId: string,
  memberId: string,
  items: Array<{ productId: string; quantity: number }>,
  purchaseDate: Date,
) {
  for (const item of items) {
    const product = await prisma.product.findUnique({ where: { id: item.productId } });
    if (!product) continue;
    const endDate = new Date(purchaseDate.getTime() + (product.durationDays ?? 30) * 24 * 60 * 60 * 1000);
    await prisma.memberMembership.create({
      data: {
        memberId,
        productId: product.id,
        startDate: purchaseDate,
        endDate,
        creditsRemaining: product.credits !== null ? product.credits * item.quantity : null,
        creditsTotal: product.credits !== null ? product.credits * item.quantity : null,
        saleId,
        ultimaRenovacaoMensalEm: product.creditRule === "MENSAL_SEM_ACUMULO" ? purchaseDate : undefined,
      },
    });
    // PLANOS.md item 3: venda paga na hora (cartão) — o mock já cria a
    // assinatura aqui mesmo, sem passar por `confirmarVendaPaga`, então o
    // registro da vaga de fundador precisa acontecer aqui também.
    await registrarVagaDeFundadorSeAplicavel(product.unitId, memberId, saleId, { product });
  }
}

function fakePixCopyPaste(): string {
  return `00020126580014BR.GOV.BCB.PIX0136${randomUUID()}5204000053039865406${(Math.random() * 999).toFixed(2)}5802BR5913CYCLE CLUB LTDA6009SAO PAULO62070503***6304${randomUUID().slice(0, 4).toUpperCase()}`;
}

function fakeQrCodeBase64(): string {
  // Placeholder minimo (1x1 px PNG) — suficiente para o front exibir algo
  // ate o checkout real do EVO/gateway estar ligado.
  return "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
}

export const mockEvoClient = new MockEvoClient();
