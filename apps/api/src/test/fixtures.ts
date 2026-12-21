import { randomInt } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { hashPassword } from "../lib/password.js";
import { addSpDays, spStartOfToday } from "../lib/datetime.js";
import { EMAIL_TEMPLATES } from "../../prisma/seed-data.js";

/**
 * Helpers de fixture para os testes de integracao (API real do Prisma,
 * banco de teste SQLite). Cada chamada gera ids/e-mails unicos (sufixo
 * aleatorio) para os testes nao colidirem entre si, mesmo compartilhando
 * um unico arquivo de banco.
 */

// Faixa bem larga (quase todo o espaco de um Int32) para a chance de
// colisao ficar desprezivel mesmo com milhares de chamadas na suite
// inteira — o Vitest reinicia o modulo (e qualquer contador) a cada
// arquivo de teste, mas todos compartilham o MESMO banco SQLite.
export function uniqueSuffix() {
  return randomInt(10_000_000, 2_000_000_000);
}

export async function createTestUnit() {
  const unit = await prisma.unit.create({ data: { name: `Unidade Teste ${uniqueSuffix()}`, idBranch: uniqueSuffix() } });
  // Os textos de e-mail (ex.: codigo 2FA) precisam existir para o Mailer
  // conseguir renderizar algo util nos testes — mesmos textos do seed real.
  await prisma.emailTemplateText.createMany({
    data: Object.entries(EMAIL_TEMPLATES).map(([template, content]) => ({ unitId: unit.id, template, ...content })),
  });
  await prisma.settings.create({ data: { unitId: unit.id } });
  return unit;
}

export async function createTestActivity(unitId: string, modality: "BIKE" | "HIIT" | "BOOTCAMP" | "GYM" = "BIKE") {
  return prisma.activity.create({
    data: { unitId, evoActivityId: uniqueSuffix(), name: modality, modality },
  });
}

export async function createTestTeacher(unitId: string) {
  const n = uniqueSuffix();
  return prisma.staffUser.create({
    data: {
      unitId,
      evoEmployeeId: n,
      name: `Professor Teste ${n}`,
      email: `professor.teste.${n}@example.com`,
      passwordHash: await hashPassword("Teste123!"),
      role: "PROFESSOR",
    },
  });
}

export async function createTestMember(unitId: string, overrides: { senha?: string; cpf?: string; evoMemberId?: number } = {}) {
  const n = uniqueSuffix();
  return prisma.member.create({
    data: {
      unitId,
      evoMemberId: overrides.evoMemberId ?? n,
      name: `Aluno Teste ${n}`,
      email: `aluno.teste.${n}@example.com`,
      passwordHash: await hashPassword(overrides.senha ?? "Teste123!"),
      birthDate: new Date(1990, 0, 1),
      referralCode: `REF${n}`,
      cpf: overrides.cpf,
    },
  });
}

export async function createTestRoomSpot(unitId: string, number: number) {
  return prisma.roomSpot.create({ data: { unitId, number, row: 1, col: number } });
}

export async function createTestSession(params: {
  unitId: string;
  activityId: string;
  teacherId: string;
  capacity?: number;
  daysFromToday?: number;
  hour?: number;
}) {
  const today = spStartOfToday();
  const day = addSpDays(today, params.daysFromToday ?? 1);
  const startsAt = new Date(day.getTime() + (params.hour ?? 10) * 60 * 60 * 1000);
  const endsAt = new Date(startsAt.getTime() + 50 * 60 * 1000);
  return prisma.classSession.create({
    data: {
      unitId: params.unitId,
      evoConfigurationId: uniqueSuffix(),
      activityId: params.activityId,
      teacherId: params.teacherId,
      startsAt,
      endsAt,
      capacity: params.capacity ?? 2,
      status: "AGENDADA",
    },
  });
}

export async function createTestProduct(
  unitId: string,
  overrides: {
    credits?: number | null;
    priceCents?: number;
    code?: string;
    creditRule?: "MENSAL_SEM_ACUMULO" | "UM_POR_DIA";
    requiresOverallContract?: boolean;
    maxUsosPorCpf?: number;
    disponivelPreVenda?: boolean;
  } = {},
) {
  const n = uniqueSuffix();
  return prisma.product.create({
    data: {
      unitId,
      type: overrides.credits === null ? "PLANO_MENSAL" : "PACOTE_CREDITO",
      name: `Produto Teste ${n}`,
      priceCents: overrides.priceCents ?? 10000,
      credits: overrides.credits === undefined ? 10 : overrides.credits,
      durationDays: 90,
      evoMembershipId: n,
      code: overrides.code,
      creditRule: overrides.creditRule,
      requiresOverallContract: overrides.requiresOverallContract ?? false,
      maxUsosPorCpf: overrides.maxUsosPorCpf,
      disponivelPreVenda: overrides.disponivelPreVenda ?? true,
    },
  });
}

/** Dá ao aluno um pacote/plano ativo com créditos para poder reservar nos testes. */
export async function giveMembership(
  memberId: string,
  unitId: string,
  overrides: { credits?: number | null } = {},
) {
  const product = await createTestProduct(unitId, { credits: overrides.credits ?? 10 });
  return prisma.memberMembership.create({
    data: {
      memberId,
      productId: product.id,
      startDate: addSpDays(spStartOfToday(), -10),
      endDate: addSpDays(spStartOfToday(), 80),
      creditsRemaining: overrides.credits === undefined ? 10 : overrides.credits,
      active: true,
    },
  });
}

/** Cria N aulas semanais (mesmo horário, 7 dias de diferença), a partir de hoje + startDaysFromToday. */
export async function createWeeklySessions(params: {
  unitId: string;
  activityId: string;
  teacherId: string;
  weeks: number;
  startDaysFromToday?: number;
  capacity?: number;
  hour?: number;
}) {
  const sessions = [];
  for (let i = 0; i < params.weeks; i++) {
    sessions.push(
      await createTestSession({
        unitId: params.unitId,
        activityId: params.activityId,
        teacherId: params.teacherId,
        capacity: params.capacity,
        hour: params.hour,
        daysFromToday: (params.startDaysFromToday ?? 7) + i * 7,
      }),
    );
  }
  return sessions;
}

/** Cria unidade + atividade (BIKE) + professor + 2 alunos + 1 aula futura com capacidade 2, prontos para os testes do EvoClient. */
export async function createBasicFixtures() {
  const unit = await createTestUnit();
  const activity = await createTestActivity(unit.id, "BIKE");
  const teacher = await createTestTeacher(unit.id);
  const member1 = await createTestMember(unit.id, { senha: "Senha123!" });
  const member2 = await createTestMember(unit.id);
  await createTestRoomSpot(unit.id, 1);
  await createTestRoomSpot(unit.id, 2);
  const session = await createTestSession({ unitId: unit.id, activityId: activity.id, teacherId: teacher.id, capacity: 2 });
  return { unit, activity, teacher, member1, member2, session };
}
