import { randomUUID } from "node:crypto";
import { faker } from "@faker-js/faker";
import { PrismaClient } from "@prisma/client";
import type { Modality } from "@cycle-club/shared";
import { hashPassword } from "../src/lib/password.js";
import { addSpDays, formatSp, spDateTime, spStartOfToday, toSpDateString } from "../src/lib/datetime.js";
import { ACTIVITIES, COMENTARIOS_AVALIACAO, EMAIL_TEMPLATES, NOMES, PRODUCTS, SOBRENOMES } from "./seed-data.js";

const prisma = new PrismaClient();
faker.seed(2026);

const SENHA_PADRAO_TESTE = "Aluno123!";
const PONTOS_POR_AULA = 10;

// ---------------------------------------------------------------------------
// Grade semanal: 8 horarios por dia, de 06:00 a ~21:00.
// PLANOS.md item 2/4: 45 minutos como duração padrão de toda aula do studio.
// ---------------------------------------------------------------------------
// REDESIGN-3.md item 5: "o studio é só indoor cycling" (confirmado em 3
// rodadas de redesign agora) — a grade de demonstração inteira virou bike,
// sem nenhuma aula de HIIT/Bootcamp/Gym pra não aparecer nem no painel da
// gestão nem no comparativo de modalidades. O enum `Modality` continua
// existindo no schema (suporta o negócio real da Overall Sports como um
// todo), só não é mais usado pelo SEED de demonstração do Cycle Club.
const SLOTS: Array<{ time: string; durationMin: number; modality: Modality }> = [
  { time: "06:00", durationMin: 45, modality: "BIKE" },
  { time: "07:00", durationMin: 45, modality: "BIKE" },
  { time: "08:00", durationMin: 45, modality: "BIKE" },
  { time: "09:15", durationMin: 45, modality: "BIKE" },
  { time: "17:00", durationMin: 45, modality: "BIKE" },
  { time: "18:00", durationMin: 45, modality: "BIKE" },
  { time: "19:00", durationMin: 45, modality: "BIKE" },
  { time: "20:00", durationMin: 45, modality: "BIKE" },
  { time: "19:30", durationMin: 45, modality: "BIKE" },
];

const CAPACITY_BY_MODALITY: Record<Modality, number> = {
  BIKE: 18, // 18 bikes de aluno (B1..B18) — a 19ª é a bike do professor, não reservável
  HIIT: 16,
  BOOTCAMP: 16,
  GYM: 12,
};

const TEACHER_INDEX_BY_MODALITY: Record<Modality, number[]> = {
  BIKE: [0, 1, 2, 3, 4, 5],
  HIIT: [2, 5],
  BOOTCAMP: [3, 5],
  GYM: [4, 5],
};

const HISTORY_DAYS = 365;
const FUTURE_DAYS = 14;
// Reduz a densidade do historico (3 dos 8 horarios/dia) para o seed terminar
// rapido sem perder volume suficiente para os relatorios (ver DECISIONS.md).
const HISTORY_SLOT_INDEXES = [1, 4, 6];

function id() {
  return randomUUID();
}

function pick<T>(arr: readonly T[]): T {
  return faker.helpers.arrayElement(arr as T[]);
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

/** CPF fake, so com o formato correto — nao precisa ser um numero valido. */
function fakeCpf() {
  const d = () => faker.number.int({ min: 0, max: 9 });
  return `${d()}${d()}${d()}.${d()}${d()}${d()}.${d()}${d()}${d()}-${d()}${d()}`;
}

async function clearDatabase() {
  // Member.referredByMemberId e auto-referencial: zera antes de apagar, para
  // o SQLite nao reclamar de FK ao remover em lote.
  await prisma.member.updateMany({ data: { referredByMemberId: null } }).catch(() => undefined);

  const tableNames = [
    "FounderSlot",
    "ProjectPhoto",
    "FitcoinsLedger",
    "MilestoneAward",
    "PushLog",
    "ClassRating",
    "WaitlistEntry",
    "Booking",
    "ScheduleAdjustment",
    "SubstitutionRequest",
    "SpecialEvent",
    "ClassSession",
    "Receivable",
    "SaleItem",
    "Sale",
    "CartItem",
    "Cart",
    "SuspensionRequest",
    "MemberMembership",
    "Referral",
    "Prospect",
    "Coupon",
    "Product",
    "FitnessAssessment",
    "Workout",
    "LoginTicket",
    "Session",
    "AuditLog",
    "EmailMessage",
    "EmailTemplateText",
    "WebhookEvent",
    "Job",
    "RoomSpot",
    "Activity",
    "Member",
    "StaffUser",
    "Settings",
    "Unit",
  ];
  for (const table of tableNames) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any)[table.charAt(0).toLowerCase() + table.slice(1)].deleteMany();
  }
}

async function seedUnitAndSettings() {
  const unit = await prisma.unit.create({
    data: { name: "Cycle Club — Unidade Centro", idBranch: 1 },
  });
  await prisma.settings.create({ data: { unitId: unit.id } });
  return unit;
}

async function seedEmailTemplates(unitId: string) {
  const data = Object.entries(EMAIL_TEMPLATES).map(([template, content]) => ({
    unitId,
    template,
    subject: content.subject,
    bodyHtml: content.bodyHtml,
  }));
  await prisma.emailTemplateText.createMany({ data });
}

async function seedActivities(unitId: string) {
  const activities = [];
  for (const def of ACTIVITIES) {
    activities.push(await prisma.activity.create({ data: { unitId, ...def } }));
  }
  return activities;
}

/**
 * Layout real da sala (EVO.md Etapa 2 + EVO-CLIENTE.md item 3): 18 bikes de
 * aluno "B1".."B18" em 2 fileiras de 9, mais a bike do professor (19ª),
 * sempre visível e nunca reservável, em destaque na frente das fileiras.
 * Tudo editável depois pela gestão — isso é só o estado inicial do seed.
 */
async function seedRoomSpots(unitId: string) {
  const alunos = Array.from({ length: 18 }, (_, i) => {
    const number = i + 1;
    return {
      unitId,
      number,
      row: Math.floor(i / 9) + 1,
      col: (i % 9) + 1,
      inMaintenance: number === 13,
      maintenanceReason: number === 13 ? "Pedal com folga — aguardando peça de reposição." : null,
    };
  });
  const professor = { unitId, number: 19, row: 0, col: 5, isProfessorSpot: true };
  await prisma.roomSpot.createMany({ data: [...alunos, professor] });
}

async function seedStaff(unitId: string) {
  const teacherNames = [
    "Ana Professora",
    "Bruno Silva",
    "Carla Mendes",
    "Diego Ramos",
    "Elaine Castro",
    "Fábio Nogueira",
  ];
  let evoEmployeeId = 500;
  const teachers = [];
  for (let i = 0; i < teacherNames.length; i++) {
    const isTestLogin = i === 0;
    teachers.push(
      await prisma.staffUser.create({
        data: {
          unitId,
          evoEmployeeId: evoEmployeeId++,
          name: teacherNames[i],
          email: isTestLogin ? "ana.professora@cycleclub.com.br" : `${teacherNames[i].toLowerCase().split(" ")[0]}@cycleclub.com.br`,
          passwordHash: await hashPassword(isTestLogin ? "Professor123!" : "Professor123!"),
          role: "PROFESSOR",
        },
      }),
    );
  }

  const admin = await prisma.staffUser.create({
    data: {
      unitId,
      evoEmployeeId: evoEmployeeId++,
      name: "Carla Administradora",
      email: "carla.admin@cycleclub.com.br",
      passwordHash: await hashPassword("Admin123!"),
      role: "ADMIN",
    },
  });

  const financeiro = await prisma.staffUser.create({
    data: {
      unitId,
      evoEmployeeId: evoEmployeeId++,
      name: "Bruno Financeiro",
      email: "bruno.financeiro@cycleclub.com.br",
      passwordHash: await hashPassword("Financeiro123!"),
      role: "FINANCEIRO",
    },
  });

  return { teachers, admin, financeiro };
}

async function seedProducts(unitId: string) {
  const products = [];
  for (const def of PRODUCTS) {
    products.push(await prisma.product.create({ data: { unitId, ...def } }));
  }
  return products;
}

interface SeedClassSession {
  id: string;
  unitId: string;
  evoConfigurationId: number;
  activityId: string;
  teacherId: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  room: string | null;
  theme: string | null;
  playlistUrl: string | null;
  status: string;
  cancelReason: string | null;
  isSpecialEvent: boolean;
}

async function seedClassSessions(
  unitId: string,
  activities: Array<{ id: string; modality: string }>,
  teachers: Array<{ id: string }>,
) {
  const activityByModality = new Map(activities.map((a) => [a.modality, a.id]));
  const teacherCounters: Record<Modality, number> = { BIKE: 0, HIIT: 0, BOOTCAMP: 0, GYM: 0 };

  function nextTeacherId(modality: Modality) {
    const indexes = TEACHER_INDEX_BY_MODALITY[modality];
    const i = teacherCounters[modality] % indexes.length;
    teacherCounters[modality] += 1;
    return teachers[indexes[i]].id;
  }

  const today = spStartOfToday();
  const sessions: SeedClassSession[] = [];
  let bikeThemeCounter = 0;
  let evoConfigurationId = 10_000;

  for (let dayOffset = -HISTORY_DAYS; dayOffset <= FUTURE_DAYS; dayOffset++) {
    const day = addSpDays(today, dayOffset);
    const isHistory = dayOffset < 0;
    const slotIndexes = isHistory ? HISTORY_SLOT_INDEXES : SLOTS.map((_, i) => i);

    for (const slotIndex of slotIndexes) {
      const slot = SLOTS[slotIndex];
      const [h, m] = slot.time.split(":").map(Number);
      const spDay = new Date(day);
      const startsAt = spDateTime(spDay.getFullYear(), spDay.getMonth() + 1, spDay.getDate(), h, m);
      const endsAt = new Date(startsAt.getTime() + slot.durationMin * 60_000);

      const activityId = activityByModality.get(slot.modality);
      if (!activityId) continue;

      let status = isHistory ? "FINALIZADA" : "AGENDADA";
      let cancelReason: string | null = null;
      if (isHistory && faker.number.int({ min: 1, max: 60 }) === 1) {
        status = "CANCELADA";
        cancelReason = "Aula cancelada por baixa demanda.";
      }

      let theme: string | null = null;
      let playlistUrl: string | null = null;
      if (slot.modality === "BIKE") {
        bikeThemeCounter++;
        if (bikeThemeCounter % 3 === 0) {
          theme = pick(["Pop Ride", "Anos 2000", "Sertanejo Power", "Rock Classics", "Eletrônica"]);
          playlistUrl = "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M";
        }
      }

      sessions.push({
        id: id(),
        unitId,
        evoConfigurationId: evoConfigurationId++,
        activityId,
        teacherId: nextTeacherId(slot.modality),
        startsAt,
        endsAt,
        capacity: CAPACITY_BY_MODALITY[slot.modality],
        room: slot.modality === "BIKE" ? "Sala de Bike" : "Sala Funcional",
        theme,
        playlistUrl,
        status,
        cancelReason,
        isSpecialEvent: false,
      });
    }
  }

  // createMany em lotes para nao sobrecarregar o driver do SQLite.
  const BATCH = 500;
  for (let i = 0; i < sessions.length; i += BATCH) {
    await prisma.classSession.createMany({ data: sessions.slice(i, i + BATCH) });
  }

  return { all: sessions, today };
}

// ---------------------------------------------------------------------------
// Alunos
// ---------------------------------------------------------------------------

type Profile = "ACTIVE" | "REGULAR" | "OCCASIONAL" | "NEAR_100" | "GHOST_15" | "GHOST_30" | "NEW_NOVATO" | "TEST";

interface SeedMemberDef {
  evoMemberId: number;
  name: string;
  email: string;
  birthDate: Date;
  createdAt: Date;
  profile: Profile;
  appearInRanking: boolean;
}

function randomBirthDate() {
  return faker.date.birthdate({ min: 18, max: 55, mode: "age" });
}

function buildMemberDefs(today: Date): SeedMemberDef[] {
  const defs: SeedMemberDef[] = [];
  let evoId = 1000;

  const usedNames = new Set<string>();
  function uniqueName(): string {
    let name = `${pick(NOMES)} ${pick(SOBRENOMES)}`;
    while (usedNames.has(name)) {
      name = `${pick(NOMES)} ${pick(SOBRENOMES)} ${pick(SOBRENOMES)}`;
    }
    usedNames.add(name);
    return name;
  }

  // 1) Aluno de teste (login documentado no README)
  defs.push({
    evoMemberId: evoId++,
    name: "Pedro Teste",
    email: "pedro.teste@cycleclub.com.br",
    birthDate: randomBirthDate(),
    createdAt: addSpDays(today, -200),
    profile: "TEST",
    appearInRanking: true,
  });

  // 2) 3 alunos perto da 100a aula
  for (let i = 0; i < 3; i++) {
    defs.push({
      evoMemberId: evoId++,
      name: uniqueName(),
      email: faker.internet.email({ firstName: `aluno.perto100.${i}` }).toLowerCase(),
      birthDate: randomBirthDate(),
      createdAt: addSpDays(today, -300),
      profile: "NEAR_100",
      appearInRanking: faker.datatype.boolean(),
    });
  }

  // 3) 3 aniversariantes desta semana
  const birthdayOffsets = [0, 3, 6];
  for (let i = 0; i < 3; i++) {
    const base = randomBirthDate();
    const target = addSpDays(today, birthdayOffsets[i]);
    const [, targetMonth, targetDay] = toSpDateString(target).split("-").map(Number);
    const birthDate = new Date(base.getFullYear(), targetMonth - 1, targetDay);
    defs.push({
      evoMemberId: evoId++,
      name: uniqueName(),
      email: faker.internet.email({ firstName: `aniversariante.${i}` }).toLowerCase(),
      birthDate,
      createdAt: addSpDays(today, -120),
      profile: "REGULAR",
      appearInRanking: faker.datatype.boolean(),
    });
  }

  // 4) 5 alunos sumidos ha ~15-20 dias
  for (let i = 0; i < 5; i++) {
    defs.push({
      evoMemberId: evoId++,
      name: uniqueName(),
      email: faker.internet.email({ firstName: `sumido15.${i}` }).toLowerCase(),
      birthDate: randomBirthDate(),
      createdAt: addSpDays(today, -150),
      profile: "GHOST_15",
      appearInRanking: false,
    });
  }

  // 5) 5 alunos sumidos ha ~30-38 dias
  for (let i = 0; i < 5; i++) {
    defs.push({
      evoMemberId: evoId++,
      name: uniqueName(),
      email: faker.internet.email({ firstName: `sumido30.${i}` }).toLowerCase(),
      birthDate: randomBirthDate(),
      createdAt: addSpDays(today, -180),
      profile: "GHOST_30",
      appearInRanking: false,
    });
  }

  // 6) 5 alunos novatos (<= 3 aulas, cadastro recente)
  for (let i = 0; i < 5; i++) {
    defs.push({
      evoMemberId: evoId++,
      name: uniqueName(),
      email: faker.internet.email({ firstName: `novato.${i}` }).toLowerCase(),
      birthDate: randomBirthDate(),
      createdAt: addSpDays(today, -faker.number.int({ min: 1, max: 9 })),
      profile: "NEW_NOVATO",
      appearInRanking: false,
    });
  }

  // 7) restante: populacao geral (ate fechar 120)
  while (defs.length < 120) {
    const joinedDaysAgo = faker.number.int({ min: 10, max: HISTORY_DAYS - 5 });
    defs.push({
      evoMemberId: evoId++,
      name: uniqueName(),
      email: faker.internet.email({ firstName: `aluno${evoId}` }).toLowerCase(),
      birthDate: randomBirthDate(),
      createdAt: addSpDays(today, -joinedDaysAgo),
      profile: pick(["ACTIVE", "REGULAR", "REGULAR", "OCCASIONAL"] as Profile[]),
      appearInRanking: faker.datatype.boolean({ probability: 0.3 }),
    });
  }

  return defs;
}

async function seedMembers(unitId: string, today: Date) {
  const defs = buildMemberDefs(today);
  const senhaHash = await hashPassword(SENHA_PADRAO_TESTE);
  const members = [];
  for (const def of defs) {
    members.push(
      await prisma.member.create({
        data: {
          unitId,
          evoMemberId: def.evoMemberId,
          name: def.name,
          email: def.email,
          passwordHash: def.profile === "TEST" ? await hashPassword("Aluno123!") : senhaHash,
          cpf: fakeCpf(),
          phone: faker.phone.number({ style: "national" }),
          birthDate: def.birthDate,
          active: true,
          appearInRanking: def.appearInRanking,
          referralCode: faker.string.alphanumeric({ length: 8, casing: "upper" }),
          createdAt: def.createdAt,
        },
      }),
    );
  }
  return members.map((m, i) => ({ member: m, profile: defs[i].profile }));
}

// ---------------------------------------------------------------------------
// Compras, planos e financeiro
// ---------------------------------------------------------------------------

interface VendaDeFundador {
  memberId: string;
  saleId: string;
}

async function seedMembershipsAndSales(
  memberEntries: Array<{ member: { id: string; createdAt: Date }; profile: Profile }>,
  products: Array<{
    id: string;
    type: string;
    code: string | null;
    creditRule: string | null;
    priceCents: number;
    credits: number | null;
    durationDays: number | null;
  }>,
  today: Date,
): Promise<VendaDeFundador[]> {
  const vendasDeFundador: VendaDeFundador[] = [];
  const experimental = products.find((p) => p.code === "CC EXPERIENCIA")!;
  const planos = products.filter((p) => p.type === "PLANO_MENSAL");
  // PLANOS.md item 2: "CC EXPERIENCIA" é só para quem nunca comprou (1 por
  // CPF) — fora do sorteio de pacote pros demais alunos do seed.
  const pacotesPagos = products.filter((p) => p.type === "PACOTE_CREDITO" && p.priceCents > 0 && p.code !== "CC EXPERIENCIA");

  // PLANOS.md item 4: "alguns alunos em cada tipo de plano" — garante pelo
  // menos 1 aluno (não-novato) em cada um dos 8 planos mensais, em vez de
  // confiar só no sorteio aleatório (que podia, por azar, deixar algum
  // plano sem nenhum aluno de demonstração).
  let indiceCoberturaPlano = 0;

  for (const { member, profile } of memberEntries) {
    const isNovato = profile === "NEW_NOVATO";
    const product = isNovato
      ? experimental
      : indiceCoberturaPlano < planos.length
        ? planos[indiceCoberturaPlano++]
        : faker.datatype.boolean({ probability: 0.6 })
          ? pick(planos)
          : pick(pacotesPagos);

    const purchaseDate = new Date(
      member.createdAt.getTime() + faker.number.int({ min: 0, max: 3 }) * 24 * 60 * 60 * 1000,
    );
    const statusRoll = faker.number.int({ min: 1, max: 100 });
    // PLANOS.md item 1: "CC EXPERIENCIA" agora custa R$39 de verdade (não é
    // mais R$0/cortesia) — o aluno "novato" do seed compra ela como uma
    // primeira compra paga normal, igual aos demais (sempre PAGO só pra
    // garantir que todo novato tenha algo ativo pra reservar no demo).
    const saleStatus = isNovato ? "PAGO" : statusRoll <= 85 ? "PAGO" : statusRoll <= 95 ? "PENDENTE" : "CANCELADO";
    const paymentMethod = pick(["PIX", "CARTAO"]);
    const paidAt = saleStatus === "PAGO" ? purchaseDate : null;

    const sale = await prisma.sale.create({
      data: {
        memberId: member.id,
        totalCents: product.priceCents,
        paymentMethod,
        status: saleStatus,
        createdAt: purchaseDate,
        paidAt,
        items: {
          create: [{ productId: product.id, quantity: 1, unitPriceCents: product.priceCents }],
        },
      },
    });

    if (product.priceCents > 0) {
      const dueDate = new Date(purchaseDate.getTime() + 5 * 24 * 60 * 60 * 1000);
      const receivableStatus = saleStatus === "PAGO" ? "PAGO" : dueDate < today ? "ATRASADO" : "PENDENTE";
      await prisma.receivable.create({
        data: {
          memberId: member.id,
          saleId: sale.id,
          amountCents: product.priceCents,
          dueDate,
          status: receivableStatus,
          paidAt: receivableStatus === "PAGO" ? paidAt : null,
        },
      });
    }

    // PLANOS.md item 3: vendas pagas de plano ilimitado viram vaga de
    // fundador no demo (ver `seedFounderSlots`, chamada pelo `main()`).
    if (saleStatus === "PAGO" && product.creditRule === "UM_POR_DIA") {
      vendasDeFundador.push({ memberId: member.id, saleId: sale.id });
    }

    if (saleStatus !== "CANCELADO") {
      const endDate = new Date(purchaseDate.getTime() + (product.durationDays ?? 30) * 24 * 60 * 60 * 1000);
      const active = endDate >= today;
      await prisma.memberMembership.create({
        data: {
          memberId: member.id,
          productId: product.id,
          startDate: purchaseDate,
          endDate,
          creditsRemaining: product.credits === null ? null : faker.number.int({ min: 0, max: product.credits }),
          // REDESIGN.md: barra de progresso "X de Y aulas" no demo.
          creditsTotal: product.credits,
          active,
          saleId: sale.id,
        },
      });
    }
  }

  return vendasDeFundador;
}

/**
 * PLANOS.md item 3/4: contador de fundadores parcialmente preenchido no
 * demo — as vendas de plano ilimitado de `seedMembershipsAndSales` contam
 * sozinhas (origem SITE); completa com algumas de balcão manuais pra
 * mostrar os dois tipos no painel da gestão.
 */
async function seedFounderSlots(unitId: string, vendasDeFundador: VendaDeFundador[]) {
  const alvo = 23; // de 60 — "parcial", nem vazio nem cheio, pra demonstração.
  const peloSite = vendasDeFundador.slice(0, Math.max(0, alvo - 3));
  await prisma.founderSlot.createMany({
    data: peloSite.map((v) => ({ unitId, memberId: v.memberId, saleId: v.saleId, origem: "SITE" })),
  });
  const faltam = alvo - peloSite.length;
  if (faltam > 0) {
    await prisma.founderSlot.createMany({
      data: Array.from({ length: faltam }, () => ({
        unitId,
        origem: "BALCAO_MANUAL",
        nota: "Lançado na conferência noturna (dado de demonstração).",
      })),
    });
  }
}

// ---------------------------------------------------------------------------
// Reservas, presenca, avaliacoes, fitcoins e marcos
// ---------------------------------------------------------------------------

interface SessionOccupancy {
  count: number;
  spots: Set<number>;
}

async function seedBookingsAndHistory(
  memberEntries: Array<{ member: { id: string; createdAt: Date; evoMemberId: number }; profile: Profile }>,
  sessionsData: { all: SeedClassSession[]; today: Date },
  today: Date,
) {
  const { all: allSessions } = sessionsData;
  const historySessions = allSessions
    .filter((s) => s.status !== "CANCELADA" && s.startsAt < today)
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const todayBikeSession = allSessions.find(
    (s) => s.startsAt >= today && s.startsAt < addSpDays(today, 1) && s.room === "Sala de Bike",
  );

  const occupancy = new Map<string, SessionOccupancy>();
  function getOccupancy(sessionId: string): SessionOccupancy {
    let o = occupancy.get(sessionId);
    if (!o) {
      o = { count: 0, spots: new Set() };
      occupancy.set(sessionId, o);
    }
    return o;
  }

  const roomSpotNumbers = Array.from({ length: 18 }, (_, i) => i + 1).filter((n) => n !== 13);

  const bookingsToCreate: Array<Record<string, unknown>> = [];
  const ratingsToCreate: Array<Record<string, unknown>> = [];
  const ledgerToCreate: Array<Record<string, unknown>> = [];
  const milestonesToCreate: Array<Record<string, unknown>> = [];

  for (const { member, profile } of memberEntries) {
    const eligible = historySessions.filter((s) => s.startsAt >= member.createdAt);
    let targetCount: number;
    let cutoffDaysAgo = 0; // 0 = sem corte (pode ter aula recente)

    switch (profile) {
      case "TEST":
        targetCount = 60;
        break;
      case "NEAR_100":
        targetCount = 99;
        break;
      case "GHOST_15":
        targetCount = faker.number.int({ min: 10, max: 25 });
        cutoffDaysAgo = faker.number.int({ min: 16, max: 19 });
        break;
      case "GHOST_30":
        targetCount = faker.number.int({ min: 10, max: 25 });
        cutoffDaysAgo = faker.number.int({ min: 32, max: 38 });
        break;
      case "NEW_NOVATO":
        targetCount = faker.number.int({ min: 0, max: 2 });
        break;
      case "ACTIVE":
        targetCount = Math.round((eligible.length / 8) * 2.2);
        break;
      case "OCCASIONAL":
        targetCount = Math.round((eligible.length / 8) * 0.3);
        break;
      default: // REGULAR
        targetCount = Math.round((eligible.length / 8) * 0.8);
    }

    let pool = eligible;
    if (cutoffDaysAgo > 0) {
      const cutoff = addSpDays(today, -cutoffDaysAgo);
      pool = eligible.filter((s) => s.startsAt <= cutoff);
    }

    const chosen = faker.helpers.arrayElements(pool, Math.min(targetCount, pool.length)).sort(
      (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
    );

    let presenceCount = 0;
    for (const session of chosen) {
      const o = getOccupancy(session.id);
      if (o.count >= session.capacity) continue;

      const statusRoll = faker.number.int({ min: 1, max: 100 });
      const status = statusRoll <= 85 ? "PRESENTE" : statusRoll <= 95 ? "FALTA" : "CANCELADA";

      let spotNumber: number | null = null;
      if (session.room === "Sala de Bike") {
        const free = roomSpotNumbers.filter((n) => !o.spots.has(n));
        if (free.length === 0) continue;
        spotNumber = pick(free);
        o.spots.add(spotNumber);
      }
      if (status !== "CANCELADA") o.count += 1;

      const bookingId = id();
      bookingsToCreate.push({
        id: bookingId,
        sessionId: session.id,
        memberId: member.id,
        spotNumber,
        status,
        source: "NORMAL",
        createdAt: new Date(session.startsAt.getTime() - 2 * 24 * 60 * 60 * 1000),
        cancelledAt: status === "CANCELADA" ? session.startsAt : null,
        cancelReason: status === "CANCELADA" ? "Cancelado pelo aluno." : null,
        attendanceSetAt: status === "PRESENTE" || status === "FALTA" ? session.endsAt : null,
      });

      if (status === "PRESENTE") {
        presenceCount += 1;
        ledgerToCreate.push({
          id: id(),
          memberId: member.id,
          delta: PONTOS_POR_AULA,
          reason: "AULA_PRESENCA",
          bookingId,
          createdAt: session.endsAt,
        });
        if ([10, 50, 100, 250, 500, 1000].includes(presenceCount)) {
          milestonesToCreate.push({
            id: id(),
            memberId: member.id,
            milestone: presenceCount,
            awardedAt: session.endsAt,
          });
        }
        if (faker.number.int({ min: 1, max: 100 }) <= 35) {
          ratingsToCreate.push({
            id: id(),
            sessionId: session.id,
            memberId: member.id,
            bookingId,
            nota: faker.number.int({ min: 3, max: 5 }),
            comentario: pick(COMENTARIOS_AVALIACAO) || null,
            createdAt: new Date(session.endsAt.getTime() + 60 * 60 * 1000),
          });
        }
      }
    }

    // Aluno "perto da 100a aula": reserva de hoje sera a 100a (RESERVADA, ainda sem presenca).
    if (profile === "NEAR_100" && todayBikeSession) {
      const o = getOccupancy(todayBikeSession.id);
      const free = roomSpotNumbers.filter((n) => !o.spots.has(n));
      if (free.length > 0) {
        const spotNumber = pick(free);
        o.spots.add(spotNumber);
        o.count += 1;
        bookingsToCreate.push({
          id: id(),
          sessionId: todayBikeSession.id,
          memberId: member.id,
          spotNumber,
          status: "RESERVADA",
          source: "NORMAL",
          createdAt: addSpDays(today, -1),
        });
      }
    }
  }

  const BATCH = 500;
  for (let i = 0; i < bookingsToCreate.length; i += BATCH) {
    await prisma.booking.createMany({ data: bookingsToCreate.slice(i, i + BATCH) as never });
  }
  for (let i = 0; i < ratingsToCreate.length; i += BATCH) {
    await prisma.classRating.createMany({ data: ratingsToCreate.slice(i, i + BATCH) as never });
  }
  for (let i = 0; i < ledgerToCreate.length; i += BATCH) {
    await prisma.fitcoinsLedger.createMany({ data: ledgerToCreate.slice(i, i + BATCH) as never });
  }
  for (let i = 0; i < milestonesToCreate.length; i += BATCH) {
    await prisma.milestoneAward.createMany({ data: milestonesToCreate.slice(i, i + BATCH) as never });
  }

  // Atualiza o saldo de fitcoins de cada aluno com a soma do ledger.
  const totalsByMember = new Map<string, number>();
  for (const entry of ledgerToCreate as Array<{ memberId: string; delta: number }>) {
    totalsByMember.set(entry.memberId, (totalsByMember.get(entry.memberId) ?? 0) + entry.delta);
  }
  for (const [memberId, total] of totalsByMember) {
    await prisma.member.update({ where: { id: memberId }, data: { fitcoinsBalance: total } });
  }

  console.log(`Reservas criadas: ${bookingsToCreate.length}`);
}

/**
 * REDESIGN-3.md item 6: o painel da gestão parecia vazio no demo —
 * "Ocupação de hoje" em 2%, "Recebido hoje R$ 0,00", gráfico de receita
 * com um pico só. Dois motivos, os dois de estatística pura:
 * - `seedBookingsAndHistory` só reserva aulas que já aconteceram
 *   (`startsAt < today`) — hoje e os próximos 14 dias ficavam praticamente
 *   sem reserva nenhuma;
 * - `seedMembershipsAndSales` espalha a data de compra de cada aluno pelo
 *   ano inteiro (perto do próprio cadastro dele) — com 120 alunos em ~355
 *   dias, é raríssimo os últimos 7 dias terem alguma venda por sorte.
 *
 * Esta função cobre as duas lacunas direto: reserva 60-90% de cada aula de
 * bike de hoje e dos próximos 14 dias, cria vendas variadas em cada um dos
 * últimos 7 dias (pra "recebido hoje" e o gráfico nunca ficarem zerados), e
 * um lote de recebíveis deste mês com inadimplência controlada (3-8%, não
 * deixada ao acaso).
 */
async function seedAtividadeRecente(
  members: Array<{ id: string }>,
  futureSessions: SeedClassSession[],
  products: Array<{ id: string; type: string; code: string | null; priceCents: number; credits: number | null; durationDays: number | null }>,
  today: Date,
) {
  const roomSpotNumbers = Array.from({ length: 18 }, (_, i) => i + 1).filter((n) => n !== 13);

  // Alguma sessão de hoje já pode ter 1 reserva prévia (aluno "perto da
  // 100ª aula", ver `seedBookingsAndHistory`) — busca o que já existe pra
  // nunca sortear o mesmo número de bike duas vezes na mesma aula.
  const occupiedBySession = new Map<string, Set<number>>();
  const existentes = await prisma.booking.findMany({
    where: { sessionId: { in: futureSessions.map((s) => s.id) }, spotNumber: { not: null } },
    select: { sessionId: true, spotNumber: true },
  });
  for (const b of existentes) {
    if (!occupiedBySession.has(b.sessionId)) occupiedBySession.set(b.sessionId, new Set());
    occupiedBySession.get(b.sessionId)!.add(b.spotNumber!);
  }

  // --- Ocupação de hoje/futuro: 60-90% de cada aula de bike. ---
  const bookingsFuturas: Array<Record<string, unknown>> = [];
  for (const session of futureSessions) {
    const jaOcupadas = occupiedBySession.get(session.id) ?? new Set<number>();
    const spotsLivres = roomSpotNumbers.filter((n) => !jaOcupadas.has(n));
    const alvoPercent = faker.number.int({ min: 60, max: 90 });
    const alvoReservas = Math.max(0, Math.round((alvoPercent / 100) * session.capacity) - jaOcupadas.size);
    const escolhidos = faker.helpers.arrayElements(members, Math.min(alvoReservas, spotsLivres.length));
    for (const member of escolhidos) {
      if (spotsLivres.length === 0) break;
      const spotNumber = spotsLivres.splice(faker.number.int({ min: 0, max: spotsLivres.length - 1 }), 1)[0];
      bookingsFuturas.push({
        id: id(),
        sessionId: session.id,
        memberId: member.id,
        spotNumber,
        status: "RESERVADA",
        source: "NORMAL",
        createdAt: new Date(session.startsAt.getTime() - 2 * 24 * 60 * 60 * 1000),
      });
    }
  }
  const BATCH = 500;
  for (let i = 0; i < bookingsFuturas.length; i += BATCH) {
    await prisma.booking.createMany({ data: bookingsFuturas.slice(i, i + BATCH) as never });
  }

  // --- Vendas variadas em cada um dos últimos 7 dias. ---
  const pacotesVariados = products.filter((p) => p.type === "PACOTE_CREDITO" && p.priceCents > 0 && p.code !== "CC EXPERIENCIA");
  for (let diasAtras = 0; diasAtras < 7; diasAtras++) {
    const dia = addSpDays(today, -diasAtras);
    const vendasHoje = faker.number.int({ min: 2, max: 5 });
    for (let i = 0; i < vendasHoje; i++) {
      const member = pick(members);
      const product = pick(pacotesVariados);
      const criadoEm = new Date(dia.getTime() + faker.number.int({ min: 8, max: 20 }) * 60 * 60 * 1000);
      // A maioria paga na hora (Pix/cartão aprovado) — só uma fatia pequena fica pendente, pra "recebido hoje" não ficar zerado.
      const pago = faker.number.int({ min: 1, max: 100 }) <= 90;
      const sale = await prisma.sale.create({
        data: {
          memberId: member.id,
          totalCents: product.priceCents,
          paymentMethod: pick(["PIX", "CARTAO"]),
          status: pago ? "PAGO" : "PENDENTE",
          createdAt: criadoEm,
          paidAt: pago ? criadoEm : null,
          items: { create: [{ productId: product.id, quantity: 1, unitPriceCents: product.priceCents }] },
        },
      });
      if (pago) {
        await prisma.memberMembership.create({
          data: {
            memberId: member.id,
            productId: product.id,
            startDate: criadoEm,
            endDate: new Date(criadoEm.getTime() + (product.durationDays ?? 30) * 24 * 60 * 60 * 1000),
            creditsRemaining: product.credits,
            creditsTotal: product.credits,
            active: true,
            saleId: sale.id,
          },
        });
      }
      await prisma.receivable.create({
        data: {
          memberId: member.id,
          saleId: sale.id,
          amountCents: product.priceCents,
          dueDate: criadoEm,
          status: pago ? "PAGO" : "PENDENTE",
          paidAt: pago ? criadoEm : null,
        },
      });
    }
  }

  // --- Recebíveis deste mês com inadimplência controlada (3-8%). ---
  const inicioMes = spDateTime(Number(formatSp(today, "yyyy")), Number(formatSp(today, "MM")), 1);
  const diasDoMesAteHoje = Math.max(1, Math.round((today.getTime() - inicioMes.getTime()) / 86_400_000));
  const totalRecebiveisMes = 40;
  // REDESIGN-3.md item 6: 3-8% pedido. O denominador real ("recebíveis
  // deste mês") soma este lote de 40 com os que já existem por conta
  // própria (compras normais + vendas recentes) — na prática fica maior
  // que 40, então o alvo aqui precisa de uma margem (testado: 2/40 sozinho
  // dava só ~2,7% depois de diluído pelo resto).
  const atrasadosAlvo = 4;
  for (let i = 0; i < totalRecebiveisMes; i++) {
    const member = pick(members);
    const dueDate = new Date(inicioMes.getTime() + faker.number.int({ min: 0, max: diasDoMesAteHoje }) * 24 * 60 * 60 * 1000);
    const status = i < atrasadosAlvo ? "ATRASADO" : faker.number.int({ min: 1, max: 100 }) <= 90 ? "PAGO" : "PENDENTE";
    await prisma.receivable.create({
      data: {
        memberId: member.id,
        amountCents: faker.number.int({ min: 3900, max: 59900 }),
        dueDate,
        status,
        paidAt: status === "PAGO" ? dueDate : null,
      },
    });
  }

  console.log(`Atividade recente: ${bookingsFuturas.length} reserva(s) futura(s), vendas e recebíveis dos últimos dias.`);
}

// ---------------------------------------------------------------------------
// Prospeccao, indicacao, cupons
// ---------------------------------------------------------------------------

async function seedProspectsAndReferrals(unitId: string, members: Array<{ id: string; referralCode: string }>) {
  const prospectOrigins: Array<"EXPERIMENTAL" | "TRAZER_AMIGO" | "MANUAL"> = ["EXPERIMENTAL", "TRAZER_AMIGO", "MANUAL"];
  for (let i = 0; i < 15; i++) {
    const origin = pick(prospectOrigins);
    const converted = faker.datatype.boolean({ probability: 0.4 });
    await prisma.prospect.create({
      data: {
        unitId,
        name: faker.person.fullName(),
        email: faker.internet.email().toLowerCase(),
        phone: faker.phone.number({ style: "national" }),
        origin,
        convertedAt: converted ? faker.date.recent({ days: 30 }) : null,
        createdAt: faker.date.recent({ days: 60 }),
      },
    });
  }

  const referrers = faker.helpers.arrayElements(members, 6);
  for (const referrer of referrers) {
    await prisma.referral.create({
      data: {
        referrerMemberId: referrer.id,
        referredEmail: faker.internet.email().toLowerCase(),
        status: pick(["PENDENTE", "CONVERTIDO", "RECOMPENSADO"]),
        createdAt: faker.date.recent({ days: 90 }),
      },
    });
  }
}

async function seedCoupons(unitId: string, adminId: string, members: Array<{ id: string }>) {
  const coupons = [
    { code: "BEMVINDO10", type: "PERCENTUAL", value: 10, active: true, maxUses: 100, usedCount: 42 },
    { code: "VOLTA20", type: "VALOR_FIXO", value: 2000, active: true, maxUses: 50, usedCount: 12 },
    { code: "VERAO15", type: "PERCENTUAL", value: 15, active: false, maxUses: 80, usedCount: 80 },
    { code: "AMIGO5", type: "VALOR_FIXO", value: 500, active: true, maxUses: 200, usedCount: 31 },
    { code: "ANIVER25", type: "PERCENTUAL", value: 25, active: true, maxUses: 1, usedCount: 0 },
    { code: "BLACKFRIDAY", type: "PERCENTUAL", value: 30, active: false, maxUses: 300, usedCount: 300 },
  ];
  for (const c of coupons) {
    await prisma.coupon.create({
      data: {
        unitId,
        code: c.code,
        type: c.type,
        value: c.value,
        validUntil: faker.date.soon({ days: 60 }),
        maxUses: c.maxUses,
        usedCount: c.usedCount,
        active: c.active,
        createdById: adminId,
        createdAt: faker.date.recent({ days: 120 }),
      },
    });
  }

  // Cupom de reativacao, restrito a um unico aluno (exemplo de uso).
  const target = pick(members);
  await prisma.coupon.create({
    data: {
      unitId,
      code: `REATIVA-${faker.string.alphanumeric({ length: 5, casing: "upper" })}`,
      type: "VALOR_FIXO",
      value: 1500,
      validUntil: faker.date.soon({ days: 30 }),
      maxUses: 1,
      usedCount: 0,
      active: true,
      source: "REATIVACAO",
      memberOnlyId: target.id,
      createdAt: faker.date.recent({ days: 10 }),
    },
  });
}

async function seedFitnessAndWorkouts(members: Array<{ id: string }>) {
  const sample = faker.helpers.arrayElements(members, Math.round(members.length * 0.3));
  for (const member of sample) {
    const assessments = faker.number.int({ min: 1, max: 3 });
    let weight = faker.number.float({ min: 55, max: 95, fractionDigits: 1 });
    for (let i = 0; i < assessments; i++) {
      weight = round2(weight + faker.number.float({ min: -2, max: 1, fractionDigits: 1 }));
      await prisma.fitnessAssessment.create({
        data: {
          memberId: member.id,
          date: faker.date.recent({ days: 180 - i * 60 }),
          weightKg: weight,
          bodyFatPercent: faker.number.float({ min: 12, max: 32, fractionDigits: 1 }),
          muscleMassKg: faker.number.float({ min: 20, max: 40, fractionDigits: 1 }),
          notes: i === 0 ? "Avaliação inicial." : "Reavaliação de acompanhamento.",
        },
      });
    }

    if (faker.datatype.boolean({ probability: 0.5 })) {
      await prisma.workout.create({
        data: {
          memberId: member.id,
          name: "Treino Funcional A",
          validUntil: faker.date.soon({ days: 45 }),
          exercises: JSON.stringify([
            { name: "Supino reto", sets: 3, reps: "12", load: "20kg" },
            { name: "Puxada frontal", sets: 3, reps: "12", load: "30kg" },
            { name: "Leg press", sets: 4, reps: "15", load: "60kg" },
            { name: "Abdominal supra", sets: 3, reps: "20" },
          ]),
        },
      });
    }
  }
}

async function seedWebhooksEmailsAndJobs(members: Array<{ id: string; evoMemberId: number }>) {
  await prisma.webhookEvent.createMany({
    data: [
      {
        eventType: "CADASTRO",
        payload: JSON.stringify({ idMember: members[0]?.evoMemberId }),
        simulated: true,
        processedAt: new Date(),
      },
      {
        eventType: "VENDA",
        payload: JSON.stringify({ idMember: members[1]?.evoMemberId, total: 299 }),
        simulated: true,
        processedAt: new Date(),
      },
    ],
  });

  await prisma.emailMessage.create({
    data: {
      toEmail: "pedro.teste@cycleclub.com.br",
      toName: "Pedro Teste",
      fromEmail: "naoresponda@cycleclub.com.br",
      subject: "Bem-vindo(a) ao Cycle Club!",
      bodyHtml: "<p>Olá Pedro,</p><p>Seja bem-vindo(a) ao Cycle Club!</p>",
      template: "BOAS_VINDAS",
    },
  });

  const jobNames = ["LEMBRETE_AULA", "SINCRONIZACAO_EVO", "RELATORIO_MENSAL"];
  for (const name of jobNames) {
    const startedAt = faker.date.recent({ days: 2 });
    await prisma.job.create({
      data: {
        name,
        status: "SUCESSO",
        startedAt,
        finishedAt: new Date(startedAt.getTime() + 1500),
        summary: "Execução de exemplo gerada pelo seed.",
      },
    });
  }
}

function printTestLogins() {
  console.log("\n==============================================");
  console.log(" Logins de teste (todos com 2FA — veja a Caixa de e-mails (dev))");
  console.log("==============================================");
  console.log(" Aluno:      pedro.teste@cycleclub.com.br      / Aluno123!");
  console.log(" Professor:  ana.professora@cycleclub.com.br   / Professor123!");
  console.log(" Admin:      carla.admin@cycleclub.com.br      / Admin123!");
  console.log(" Financeiro: bruno.financeiro@cycleclub.com.br / Financeiro123!");
  console.log("==============================================\n");
}

async function main() {
  console.log("Limpando banco...");
  await clearDatabase();

  console.log("Criando unidade, configurações e textos de e-mail...");
  const unit = await seedUnitAndSettings();
  await seedEmailTemplates(unit.id);

  console.log("Criando modalidades, bikes, equipe e catálogo...");
  const activities = await seedActivities(unit.id);
  await seedRoomSpots(unit.id);
  const { teachers, admin } = await seedStaff(unit.id);
  const products = await seedProducts(unit.id);

  console.log("Gerando agenda (histórico de 12 meses + próximos 14 dias)...");
  const today = spStartOfToday();
  const sessionsData = await seedClassSessions(unit.id, activities, teachers);

  console.log("Criando 120 alunos...");
  const memberEntries = await seedMembers(unit.id, today);
  const members = memberEntries.map((e) => e.member);

  console.log("Gerando compras, planos e financeiro...");
  const vendasDeFundador = await seedMembershipsAndSales(memberEntries, products, today);
  await seedFounderSlots(unit.id, vendasDeFundador);

  console.log("Gerando reservas, presenças, avaliações e pontos (pode levar um tempo)...");
  await seedBookingsAndHistory(memberEntries, sessionsData, today);

  console.log("Gerando ocupação de hoje/futuro, vendas recentes e inadimplência controlada...");
  const futureSessions = sessionsData.all.filter((s) => s.startsAt >= today && s.room === "Sala de Bike");
  // O aluno "TEST" (Pedro Teste) é a conta de login rápido/e2e — precisa
  // ficar de fora do sorteio aleatório de reservas futuras e vendas, senão
  // ele aparece com dias já lotados (1 reserva/dia por plano) sem nenhuma
  // ação do próprio fluxo de teste, quebrando o `fluxo-completo.spec.ts`.
  const membersParaSorteio = memberEntries.filter((e) => e.profile !== "TEST").map((e) => e.member);
  await seedAtividadeRecente(membersParaSorteio, futureSessions, products, today);

  console.log("Gerando prospects, indicações e cupons...");
  await seedProspectsAndReferrals(unit.id, members);
  await seedCoupons(unit.id, admin.id, members);

  console.log("Gerando avaliações físicas e treinos...");
  await seedFitnessAndWorkouts(members);

  console.log("Gerando exemplos de webhook, e-mail e jobs...");
  await seedWebhooksEmailsAndJobs(members);

  printTestLogins();
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
