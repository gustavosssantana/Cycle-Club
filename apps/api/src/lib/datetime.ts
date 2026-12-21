import { fromZonedTime, toZonedTime, formatInTimeZone } from "date-fns-tz";

/**
 * Todo horario de negocio (agenda, lembretes, relatorios) e tratado no fuso
 * America/Sao_Paulo, como pedido na secao 2 do CLAUDE.md. O banco guarda o
 * instante UTC correto (via `fromZonedTime`); exibicao/relatorios usam
 * `formatInTimeZone`/`toZonedTime` para voltar ao horario de Sao Paulo.
 */
export const TZ = "America/Sao_Paulo";

/** Constroi o instante UTC correspondente a um horario de parede em SP. */
export function spDateTime(year: number, month: number, day: number, hour = 0, minute = 0): Date {
  const wallClock = new Date(year, month - 1, day, hour, minute, 0, 0);
  return fromZonedTime(wallClock, TZ);
}

/** "AAAA-MM-DD" (fuso SP) a partir de um instante UTC. */
export function toSpDateString(date: Date): string {
  return formatInTimeZone(date, TZ, "yyyy-MM-dd");
}

/** "HH:mm" (fuso SP) a partir de um instante UTC. */
export function toSpTimeString(date: Date): string {
  return formatInTimeZone(date, TZ, "HH:mm");
}

/** Combina uma data "AAAA-MM-DD" com um horario "HH:mm", ambos em fuso SP. */
export function parseSpDateAndTime(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [h, mi] = timeStr.split(":").map(Number);
  return spDateTime(y, m, d, h, mi);
}

/** Meia-noite de "hoje" em SP, como instante UTC. Base para toda a agenda. */
export function spStartOfToday(referenceUtc: Date = new Date()): Date {
  const spNow = toZonedTime(referenceUtc, TZ);
  return spDateTime(spNow.getFullYear(), spNow.getMonth() + 1, spNow.getDate());
}

/** Soma `days` dias a um instante UTC, preservando o horario de parede em SP. */
export function addSpDays(date: Date, days: number): Date {
  const spDate = toZonedTime(date, TZ);
  spDate.setDate(spDate.getDate() + days);
  return fromZonedTime(spDate, TZ);
}

export function formatSp(date: Date, pattern: string): string {
  return formatInTimeZone(date, TZ, pattern);
}
