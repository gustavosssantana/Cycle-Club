/**
 * Enums compartilhados entre API e Web.
 * Mantidos como `const` + union type (em vez de `enum` do TS) para serem
 * leves em runtime e faceis de validar com Zod (z.enum).
 */

export const USER_ROLES = ["ALUNO", "PROFESSOR", "ADMIN", "FINANCEIRO"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const MODALITIES = ["BIKE", "HIIT", "BOOTCAMP", "GYM"] as const;
export type Modality = (typeof MODALITIES)[number];

export const SESSION_STATUS = ["AGENDADA", "FINALIZADA", "CANCELADA"] as const;
export type SessionStatus = (typeof SESSION_STATUS)[number];

export const BOOKING_STATUS = [
  "RESERVADA",
  "CANCELADA",
  "PRESENTE",
  "FALTA",
  "FALTA_JUSTIFICADA",
  "LISTA_ESPERA",
] as const;
export type BookingStatus = (typeof BOOKING_STATUS)[number];

export const SPOT_STATUS = ["LIVRE", "OCUPADA", "MANUTENCAO", "PROFESSOR"] as const;
export type SpotStatus = (typeof SPOT_STATUS)[number];

export const PAYMENT_METHOD = ["PIX", "CARTAO", "CORTESIA"] as const;
export type PaymentMethod = (typeof PAYMENT_METHOD)[number];

export const PAYMENT_STATUS = ["PENDENTE", "PAGO", "CANCELADO", "EXPIRADO"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];

export const PRODUCT_TYPE = ["PACOTE_CREDITO", "PLANO_MENSAL", "EVENTO_ESPECIAL"] as const;
export type ProductType = (typeof PRODUCT_TYPE)[number];

export const COUPON_TYPE = ["PERCENTUAL", "VALOR_FIXO"] as const;
export type CouponType = (typeof COUPON_TYPE)[number];

export const SCHEDULE_ADJUSTMENT_STATUS = ["PENDENTE", "APROVADO", "REJEITADO"] as const;
export type ScheduleAdjustmentStatus = (typeof SCHEDULE_ADJUSTMENT_STATUS)[number];

export const SUBSTITUTION_STATUS = ["PENDENTE", "APROVADO", "REJEITADO"] as const;
export type SubstitutionStatus = (typeof SUBSTITUTION_STATUS)[number];

export const SUSPENSION_STATUS = ["PENDENTE", "APROVADO", "REJEITADO"] as const;
export type SuspensionStatus = (typeof SUSPENSION_STATUS)[number];

export const JOB_STATUS = ["SUCESSO", "ERRO", "EXECUTANDO"] as const;
export type JobStatus = (typeof JOB_STATUS)[number];

export const JOB_NAME = [
  "LEMBRETE_AULA",
  "LISTA_ESPERA_EXPIRACAO",
  "CARRINHO_ABANDONADO",
  "CREDITOS_VENCENDO",
  "REATIVACAO_SUMIDOS",
  "SEQUENCIA_POS_EXPERIMENTAL",
  "ANIVERSARIO",
  "RELATORIO_MENSAL",
  "SINCRONIZACAO_EVO",
  "CONFIRMACAO_PAGAMENTOS",
  "SINCRONIZACAO_FINANCEIRO",
  "RENOVACAO_CREDITOS_MENSAL",
] as const;
export type JobName = (typeof JOB_NAME)[number];

export const EMAIL_TEMPLATE = [
  "CONFIRMACAO_RESERVA",
  "CANCELAMENTO_RESERVA",
  "CONFIRMACAO_COMPRA",
  "BOAS_VINDAS",
  "LEMBRETE_AULA",
  "VAGA_LISTA_ESPERA",
  "CARRINHO_ABANDONADO",
  "CREDITO_ACABANDO",
  "CREDITO_VENCENDO",
  "REATIVACAO",
  "POS_EXPERIMENTAL_D1",
  "POS_EXPERIMENTAL_D3",
  "POS_EXPERIMENTAL_D7",
  "MARCO_AULAS",
  "ANIVERSARIO",
  "RELATORIO_MENSAL",
  "CODIGO_2FA",
  "REDEFINIR_SENHA",
  "CADASTRO_CONFIRMACAO",
  "DISPARO_MANUAL",
] as const;
export type EmailTemplate = (typeof EMAIL_TEMPLATE)[number];

export const AUDIT_ACTION = [
  "CRIAR",
  "ATUALIZAR",
  "EXCLUIR",
  "APROVAR",
  "REJEITAR",
  "LOGIN",
  "LOGOUT",
  "EXPORTAR",
] as const;
export type AuditAction = (typeof AUDIT_ACTION)[number];

export const MILESTONES = [10, 50, 100, 250, 500, 1000] as const;
