import { describe, expect, it } from "vitest";
import { addSpDays, parseSpDateAndTime, spDateTime, toSpDateString, toSpTimeString } from "./datetime.js";

describe("datetime (fuso America/Sao_Paulo)", () => {
  it("spDateTime cria o instante UTC correto para um horario de parede em SP", () => {
    // 10:00 em Sao Paulo (UTC-3, sem horario de verao atualmente) = 13:00 UTC.
    const date = spDateTime(2026, 6, 15, 10, 0);
    expect(date.toISOString()).toBe("2026-06-15T13:00:00.000Z");
  });

  it("toSpDateString e toSpTimeString revertem para o horario de parede original", () => {
    const date = spDateTime(2026, 3, 1, 7, 30);
    expect(toSpDateString(date)).toBe("2026-03-01");
    expect(toSpTimeString(date)).toBe("07:30");
  });

  it("parseSpDateAndTime combina data e hora no fuso correto", () => {
    const date = parseSpDateAndTime("2026-12-25", "18:00");
    expect(toSpDateString(date)).toBe("2026-12-25");
    expect(toSpTimeString(date)).toBe("18:00");
  });

  it("addSpDays preserva o horario de parede ao somar dias", () => {
    const date = spDateTime(2026, 1, 30, 9, 0);
    const nextMonth = addSpDays(date, 3);
    expect(toSpDateString(nextMonth)).toBe("2026-02-02");
    expect(toSpTimeString(nextMonth)).toBe("09:00");
  });
});
