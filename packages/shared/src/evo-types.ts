/**
 * Tipos "nossos" para tudo que vem ou vai para o EVO.
 *
 * O formato exato de cada payload da API real do EVO so sera confirmado
 * quando tivermos as credenciais. Por isso definimos aqui o formato que
 * O NOSSO sistema usa internamente; o `HttpEvoClient` (apps/api/src/evo/mappers.ts)
 * e o unico lugar que converte o JSON real do EVO para estes tipos.
 * Campos marcados com `// TODO: conferir campo real do EVO` devem ser
 * revisados assim que a integracao live for testada.
 */

export interface EvoMember {
  idMember: number;
  name: string;
  email: string;
  cpf?: string;
  phone?: string;
  birthDate: string; // ISO yyyy-mm-dd
  photoUrl?: string | null;
  active: boolean;
  branchId: number;
}

export interface EvoAuthResult {
  idMember: number;
  name: string;
  email: string;
  token: string; // token interno do EVO (opaco para nos)
}

export interface EvoActivity {
  idActivity: number;
  name: string;
  modality: string; // ex.: "Bike", "HIIT", "Bootcamp", "Gym"
  color?: string;
}

export interface EvoScheduleSlot {
  idConfiguration: number;
  idActivity: number;
  activityName: string;
  date: string; // ISO yyyy-mm-dd
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  teacherId: number;
  teacherName: string;
  capacity: number;
  occupied: number;
  status: "ABERTA" | "LOTADA" | "FINALIZADA" | "CANCELADA";
  room?: string;
}

export interface EvoSessionDetail extends EvoScheduleSlot {
  bookings: EvoBookingSummary[];
}

export interface EvoBookingSummary {
  idBooking: string;
  idMember: number;
  memberName: string;
  slotNumber?: number | null;
  status: "RESERVADA" | "CANCELADA" | "PRESENTE" | "FALTA" | "FALTA_JUSTIFICADA";
}

export interface EvoUnavailableSpot {
  slotNumber: number;
  reason: "OCUPADA" | "MANUTENCAO";
}

export interface EvoBookingRequest {
  idConfiguration: number;
  date: string;
  slotNumber: number;
  idMember: number;
}

export interface EvoBookingResult {
  idBooking: string;
}

export type EvoAttendanceStatus = 0 | 1 | 2; // 0 presente, 1 falta, 2 falta justificada

export interface EvoMemberSession {
  idBooking: string;
  idActivity: number;
  activityName: string;
  date: string;
  startTime: string;
  status: EvoBookingSummary["status"];
  teacherName: string;
}

export interface EvoExperimentalClassRequest {
  name: string;
  email: string;
  phone: string;
  idConfiguration: number;
  date: string;
}

export interface EvoProspect {
  idProspect: string;
  name: string;
  email: string;
  phone: string;
  originBranch: number;
  createdAt: string;
}

export interface EvoMembership {
  idMembership: number;
  name: string;
  type: "PACOTE_CREDITO" | "PLANO_MENSAL";
  credits?: number | null; // null = ilimitado (plano mensal)
  durationDays: number;
  price: number;
}

export interface EvoMemberMembership {
  idMemberMembership: string;
  idMembership: number;
  idMember: number;
  startDate: string;
  endDate: string;
  creditsRemaining: number | null;
  active: boolean;
}

export interface EvoSuspensionRequest {
  idMemberMembership: string;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface EvoService {
  idService: number;
  name: string;
  price: number;
}

export interface EvoSaleItem {
  idMembership?: number;
  idService?: number;
  quantity: number;
  unitPrice: number;
}

export interface EvoSaleRequest {
  idMember: number;
  items: EvoSaleItem[];
  voucherCode?: string;
  paymentMethod: "PIX" | "CARTAO" | "CORTESIA";
}

export interface EvoSale {
  idSale: string;
  idMember: number;
  total: number;
  paymentMethod: "PIX" | "CARTAO" | "CORTESIA";
  status: "PENDENTE" | "PAGO" | "CANCELADO";
  createdAt: string;
}

export interface EvoCart {
  idCart: string;
  idMember: number;
  items: EvoSaleItem[];
  createdAt: string;
  status: "ABERTO" | "FINALIZADO" | "ABANDONADO";
}

export interface EvoPixQrCode {
  qrCodeBase64: string;
  copyPaste: string;
  expiresAt: string;
}

export interface EvoVoucher {
  code: string;
  type: "PERCENTUAL" | "VALOR_FIXO";
  value: number;
  validUntil: string;
  maxUses: number;
  used: number;
  active: boolean;
}

export interface EvoReceivable {
  idReceivable: string;
  idMember: number;
  memberName: string;
  amount: number;
  dueDate: string;
  status: "PENDENTE" | "PAGO" | "ATRASADO";
}

export interface EvoActiveClient {
  idMember: number;
  name: string;
  membershipName: string;
}

export interface EvoNotRenewed {
  idMember: number;
  name: string;
  endedAt: string;
}

export interface EvoFitcoins {
  idMember: number;
  balance: number;
}

export interface EvoFitnessAssessment {
  idAssessment: string;
  idMember: number;
  date: string;
  weightKg: number;
  bodyFatPercent?: number;
  muscleMassKg?: number;
  notes?: string;
}

export interface EvoWorkout {
  idWorkout: string;
  idMember: number;
  name: string;
  validUntil: string;
  exercises: Array<{
    name: string;
    sets: number;
    reps: string;
    load?: string;
  }>;
}

export interface EvoEmployee {
  idEmployee: number;
  name: string;
  email: string;
  role: string;
}

export interface EvoWebhookEvent {
  eventType: "RESERVA" | "VENDA" | "PRESENCA" | "CADASTRO";
  payload: Record<string, unknown>;
  occurredAt: string;
}
