/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  EvoActiveClient,
  EvoActivity,
  EvoAuthResult,
  EvoBookingSummary,
  EvoCart,
  EvoEmployee,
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
  EvoScheduleSlot,
  EvoService,
  EvoSessionDetail,
  EvoUnavailableSpot,
  EvoVoucher,
  EvoWorkout,
} from "@cycle-club/shared";

/**
 * Converte o JSON cru devolvido pela API real do EVO para os nossos tipos
 * (packages/shared/src/evo-types.ts). SO o `HttpEvoClient` usa este
 * arquivo — o `MockEvoClient` ja trabalha direto com o Prisma.
 *
 * Como ainda nao temos acesso a API real (nem a documentacao completa de
 * cada payload), os nomes de campo abaixo sao a melhor suposicao com base
 * no padrao do restante da API do EVO (camelCase, nomes como `idMember`,
 * `idActivity` etc. — os mesmos usados na tabela de endpoints do
 * CLAUDE.md). Cada suposicao tem um `// TODO: conferir campo real do EVO`
 * — revise todos antes de validar a integracao live pela primeira vez.
 */

export function mapEvoAuthResult(raw: any): EvoAuthResult {
  return {
    idMember: raw.idMember ?? raw.id, // TODO: conferir campo real do EVO
    name: raw.name ?? raw.firstName ? `${raw.firstName} ${raw.lastName ?? ""}`.trim() : raw.name, // TODO: conferir campo real do EVO
    email: raw.email,
    token: raw.accessToken ?? raw.token, // TODO: conferir campo real do EVO
  };
}

export function mapEvoMember(raw: any): EvoMember {
  return {
    idMember: raw.idMember ?? raw.id, // TODO: conferir campo real do EVO
    name: raw.name ?? `${raw.firstName ?? ""} ${raw.lastName ?? ""}`.trim(),
    email: raw.email,
    cpf: raw.document ?? raw.cpf, // TODO: conferir campo real do EVO
    phone: raw.cellphone ?? raw.phone, // TODO: conferir campo real do EVO
    birthDate: raw.birthDate ?? raw.birth_date,
    photoUrl: raw.photo ?? raw.imageUrl ?? null, // TODO: conferir campo real do EVO
    active: raw.status === "Active" || raw.active === true, // TODO: conferir valores possiveis de status no EVO
    branchId: raw.idBranch ?? 1,
  };
}

export function mapEvoActivity(raw: any): EvoActivity {
  return {
    idActivity: raw.idActivity ?? raw.id,
    name: raw.name,
    modality: raw.name, // TODO: conferir se o EVO tem um campo proprio de "modalidade"/categoria
    color: raw.color,
  };
}

export function mapEvoScheduleSlot(raw: any): EvoScheduleSlot {
  const capacity = raw.capacity ?? raw.spots ?? 0;
  const occupied = raw.occupation ?? raw.bookings ?? raw.occupied ?? 0; // TODO: conferir campo real do EVO
  return {
    idConfiguration: raw.idConfiguration ?? raw.id,
    idActivity: raw.idActivity,
    activityName: raw.activity ?? raw.activityName ?? raw.name,
    date: raw.date,
    startTime: raw.startTime ?? raw.hourFrom, // TODO: conferir campo real do EVO
    endTime: raw.endTime ?? raw.hourTo, // TODO: conferir campo real do EVO
    teacherId: raw.idTeacher ?? raw.idEmployee, // TODO: conferir campo real do EVO
    teacherName: raw.teacherName ?? raw.employeeName ?? raw.instructor, // TODO: conferir campo real do EVO
    capacity,
    occupied,
    // Confirmado em EVO.md Etapa 3: `raw.status` do EVO é um CÓDIGO NUMÉRICO
    // (ex.: 12), sem documentação do significado de cada valor — nunca usar
    // direto (quebraria o tipo "ABERTA"|"LOTADA"|"FINALIZADA"|"CANCELADA").
    // Calculamos nós mesmos a partir da ocupação e da data/hora da aula.
    status: occupied >= capacity && capacity > 0 ? "LOTADA" : isNoPassado(raw.date, raw.endTime) ? "FINALIZADA" : "ABERTA",
    room: raw.room,
  };
}

function isNoPassado(date: string | undefined, endTime: string | undefined): boolean {
  if (!date) return false;
  const fim = new Date(`${date}T${endTime ?? "23:59"}:00`);
  return !Number.isNaN(fim.getTime()) && fim.getTime() < Date.now();
}

export function mapEvoBookingSummary(raw: any): EvoBookingSummary {
  return {
    idBooking: String(raw.idBooking ?? raw.id),
    idMember: raw.idMember,
    memberName: raw.memberName ?? raw.name,
    slotNumber: raw.slotNumber ?? raw.spotNumber ?? null, // TODO: conferir campo real do EVO
    status: raw.status, // TODO: conferir valores de status do EVO (presumimos os mesmos nomes da secao 5)
  };
}

export function mapEvoSessionDetail(raw: any): EvoSessionDetail {
  return {
    ...mapEvoScheduleSlot(raw),
    bookings: Array.isArray(raw.bookings) ? raw.bookings.map(mapEvoBookingSummary) : [],
  };
}

export function mapEvoUnavailableSpot(raw: any): EvoUnavailableSpot {
  return {
    slotNumber: raw.slotNumber ?? raw.spotNumber ?? raw.number, // TODO: conferir campo real do EVO
    reason: raw.reason ?? (raw.maintenance ? "MANUTENCAO" : "OCUPADA"), // TODO: conferir campo real do EVO
  };
}

export function mapEvoMemberSession(raw: any): EvoMemberSession {
  return {
    idBooking: String(raw.idBooking ?? raw.id),
    idActivity: raw.idActivity,
    activityName: raw.activityName ?? raw.activity,
    date: raw.date,
    startTime: raw.startTime,
    status: raw.status,
    teacherName: raw.teacherName ?? raw.instructor,
  };
}

export function mapEvoProspect(raw: any): EvoProspect {
  return {
    idProspect: String(raw.idProspect ?? raw.id),
    name: raw.name,
    email: raw.email,
    phone: raw.cellphone ?? raw.phone, // TODO: conferir campo real do EVO
    originBranch: raw.idBranch ?? 1,
    createdAt: raw.registerDate ?? raw.createdAt ?? new Date().toISOString(), // TODO: conferir campo real do EVO
  };
}

/**
 * Confirmado em EVO.md Etapa 3 com uma chamada real a `/api/v3/membership`
 * (ver `apps/api/src/evo/__fixtures__/memberships.json`): o nome do contrato
 * vem em `nameMembership` (não `name`); a duração vem em `duration` +
 * `durationType` ("Months" | "Days"); se é pacote de crédito ou plano
 * ilimitado vem de `entries.entriesQuantity` (> 0 = pacote; 0 = ilimitado —
 * o campo `entries.entriesTypeDescription` da EVO diz "Unlimited" mesmo
 * quando `entriesQuantity` é > 0, então confiamos só na quantidade, não no
 * texto); o preço vem em `value`, em reais (não centavos).
 */
export function mapEvoMembership(raw: any): EvoMembership {
  const name = raw.nameMembership ?? raw.displayName ?? raw.name;
  const entriesQuantity: number = raw.entries?.entriesQuantity ?? 0;
  const duration: number = raw.duration ?? raw.durationDays ?? 30;
  const durationDays = raw.durationType === "Days" ? duration : duration * 30; // "Months" (ou ausente) -> aproxima o mês em 30 dias
  return {
    idMembership: raw.idMembership ?? raw.id,
    name,
    type: entriesQuantity > 0 ? "PACOTE_CREDITO" : "PLANO_MENSAL",
    credits: entriesQuantity > 0 ? entriesQuantity : null,
    durationDays,
    price: raw.value ?? raw.price ?? 0,
  };
}

export function mapEvoMemberMembership(raw: any): EvoMemberMembership {
  return {
    idMemberMembership: String(raw.idMemberMembership ?? raw.id),
    idMembership: raw.idMembership,
    idMember: raw.idMember,
    startDate: raw.startDate ?? raw.registerDate,
    endDate: raw.endDate ?? raw.expiredDate, // TODO: conferir campo real do EVO
    creditsRemaining: raw.sessionsRemaining ?? null, // TODO: conferir campo real do EVO
    active: raw.active ?? raw.status === "Active",
  };
}

export function mapEvoService(raw: any): EvoService {
  return { idService: raw.idService ?? raw.id, name: raw.name, price: raw.value ?? raw.price ?? 0 };
}

export function mapEvoSale(raw: any): EvoSale {
  return {
    idSale: String(raw.idSale ?? raw.id),
    idMember: raw.idMember,
    total: raw.totalValue ?? raw.total ?? 0, // TODO: conferir campo real do EVO
    paymentMethod: raw.paymentMethod ?? "PIX", // TODO: conferir valores possiveis
    status: raw.status ?? "PENDENTE", // TODO: conferir valores possiveis
    createdAt: raw.saleDate ?? raw.createdAt ?? new Date().toISOString(), // TODO: conferir campo real do EVO
  };
}

export function mapEvoCart(raw: any): EvoCart {
  return {
    idCart: String(raw.idCart ?? raw.id),
    idMember: raw.idMember,
    items: Array.isArray(raw.items) ? raw.items : [], // TODO: conferir formato real dos itens do carrinho
    createdAt: raw.createdAt ?? new Date().toISOString(),
    status: raw.status ?? "ABERTO", // TODO: conferir valores possiveis
  };
}

export function mapEvoPixQrCode(raw: any): EvoPixQrCode {
  return {
    qrCodeBase64: raw.qrCode ?? raw.qrCodeBase64, // TODO: conferir campo real do EVO
    copyPaste: raw.qrCodeCopyPaste ?? raw.copyPaste, // TODO: conferir campo real do EVO
    expiresAt: raw.expirationDate ?? raw.expiresAt, // TODO: conferir campo real do EVO
  };
}

export function mapEvoVoucher(raw: any): EvoVoucher {
  return {
    code: raw.code ?? raw.voucher,
    type: raw.discountType ?? "PERCENTUAL", // TODO: conferir valores possiveis
    value: raw.value ?? raw.discountValue ?? 0,
    validUntil: raw.validUntil ?? raw.expirationDate,
    maxUses: raw.maxUses ?? raw.quantity ?? 1, // TODO: conferir campo real do EVO
    used: raw.used ?? raw.usedQuantity ?? 0, // TODO: conferir campo real do EVO
    active: raw.active ?? true,
  };
}

export function mapEvoReceivable(raw: any): EvoReceivable {
  return {
    idReceivable: String(raw.idReceivable ?? raw.id),
    idMember: raw.idMember,
    memberName: raw.memberName ?? raw.name,
    amount: raw.value ?? raw.amount ?? 0,
    dueDate: raw.dueDate,
    status: raw.status ?? "PENDENTE", // TODO: conferir valores possiveis
  };
}

export function mapEvoActiveClient(raw: any): EvoActiveClient {
  return { idMember: raw.idMember ?? raw.id, name: raw.name, membershipName: raw.membershipName ?? raw.membership };
}

export function mapEvoNotRenewed(raw: any): EvoNotRenewed {
  return { idMember: raw.idMember ?? raw.id, name: raw.name, endedAt: raw.endDate ?? raw.expiredDate };
}

export function mapEvoFitcoins(raw: any): EvoFitcoins {
  return { idMember: raw.idMember, balance: raw.balance ?? raw.total ?? 0 }; // TODO: conferir campo real do EVO
}

export function mapEvoFitnessAssessment(raw: any): EvoFitnessAssessment {
  return {
    idAssessment: String(raw.idAssessment ?? raw.id),
    idMember: raw.idMember,
    date: raw.date ?? raw.evaluationDate, // TODO: conferir campo real do EVO
    weightKg: raw.weight ?? raw.weightKg ?? 0,
    bodyFatPercent: raw.bodyFatPercentage ?? raw.bodyFatPercent, // TODO: conferir campo real do EVO
    muscleMassKg: raw.muscleMass ?? raw.muscleMassKg, // TODO: conferir campo real do EVO
    notes: raw.notes ?? raw.observation,
  };
}

export function mapEvoWorkout(raw: any): EvoWorkout {
  return {
    idWorkout: String(raw.idWorkout ?? raw.id),
    idMember: raw.idMember,
    name: raw.name,
    validUntil: raw.expirationDate ?? raw.validUntil, // TODO: conferir campo real do EVO
    exercises: Array.isArray(raw.exercises)
      ? raw.exercises.map((e: any) => ({
          name: e.name,
          sets: e.sets ?? e.series ?? 0, // TODO: conferir campo real do EVO
          reps: String(e.reps ?? e.repetitions ?? ""), // TODO: conferir campo real do EVO
          load: e.load,
        }))
      : [],
  };
}

/**
 * Confirmado em EVO.md Etapa 3 com uma chamada real a `/api/v2/employees`:
 * não tem campo `email` nem `role` — o e-mail vem em `currentEmail` (ou
 * `login`) e o cargo em `jobPosition`. O array vem direto na raiz (sem
 * envelope, diferente de `/api/v3/membership`).
 */
export function mapEvoEmployee(raw: any): EvoEmployee {
  return {
    idEmployee: raw.idEmployee ?? raw.id,
    name: raw.name,
    email: raw.currentEmail ?? raw.login ?? raw.email,
    role: raw.jobPosition ?? raw.role ?? raw.occupation,
  };
}
