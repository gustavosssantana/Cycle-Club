import type { PeriodoQuery } from "@cycle-club/shared";
import { addSpDays, formatSp, parseSpDateAndTime, spDateTime, spStartOfToday } from "../../lib/datetime.js";

/** Resolve "de"/"ate" opcionais do filtro de periodo — padrao: mes atual. */
export function resolvePeriodo(query: PeriodoQuery): { de: Date; ate: Date } {
  const hoje = spStartOfToday();
  const de = query.de
    ? parseSpDateAndTime(query.de, "00:00")
    : spDateTime(Number(formatSp(hoje, "yyyy")), Number(formatSp(hoje, "MM")), 1);
  const ate = query.ate ? addSpDays(parseSpDateAndTime(query.ate, "00:00"), 1) : addSpDays(hoje, 1);
  return { de, ate };
}
