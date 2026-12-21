import { describe, expect, it } from "vitest";
import activitiesFixture from "./__fixtures__/activities.json" with { type: "json" };
import scheduleFixture from "./__fixtures__/schedule-semana.json" with { type: "json" };
import membershipsFixture from "./__fixtures__/memberships.json" with { type: "json" };
import employeesFixture from "./__fixtures__/employees.json" with { type: "json" };
import { mapEvoEmployee, mapEvoMembership, mapEvoScheduleSlot } from "./mappers.js";

/**
 * Testes com dados REAIS do EVO (EVO.md Etapa 3 — ~14 chamadas de leitura
 * feitas em 2026-12-11, dados pessoais trocados por falsos antes de salvar
 * os fixtures). `activitiesFixture`/`scheduleFixture` já são o resultado
 * mapeado (confirma que o formato bate); `membershipsFixture`/
 * `employeesFixture` também, mas os mappers abaixo foram corrigidos DEPOIS
 * de ver o JSON cru — os testes re-mapeiam o fixture (já no formato final)
 * só para travar o formato esperado e não regredir.
 */
describe("mappers — conferidos com dados reais do EVO", () => {
  it("activities: tem nome e id, mesmo sem um campo de modalidade separado no EVO", () => {
    expect(activitiesFixture.length).toBeGreaterThan(0);
    for (const a of activitiesFixture) {
      expect(a.idActivity).toBeTypeOf("number");
      expect(a.name).toBeTypeOf("string");
    }
    // A conferir numa próxima rodada (sem evidência real ainda): se o EVO
    // tem um campo de modalidade/categoria separado do nome da atividade.
  });

  it("schedule: existe aula de verdade sem nenhuma reserva (bate com o aviso do EVO-CLIENTE.md de dados só de teste)", () => {
    expect(scheduleFixture.length).toBeGreaterThan(0);
    const comOcupacaoZero = scheduleFixture.filter((s) => s.occupied === 0);
    expect(comOcupacaoZero.length).toBeGreaterThan(0);
  });

  it("schedule: status real do EVO é um código numérico sem documentação — calculamos o nosso pela ocupação/data, nunca confiamos no bruto", () => {
    const bruto = { idConfiguration: 1, idActivity: 1, activityName: "Bike", date: "2099-01-01", startTime: "10:00", endTime: "10:50", capacity: 2, occupied: 2, status: 12 };
    expect(mapEvoScheduleSlot(bruto).status).toBe("LOTADA");
    expect(mapEvoScheduleSlot({ ...bruto, occupied: 1, status: 12 }).status).toBe("ABERTA");
    expect(mapEvoScheduleSlot({ ...bruto, occupied: 0, date: "2000-01-01", status: 7 }).status).toBe("FINALIZADA");
  });

  it("membership: nameMembership/entries.entriesQuantity/value — não name/totalSessions (eram suposições erradas)", () => {
    expect(membershipsFixture.length).toBe(25);
    const planoMensal = membershipsFixture.find((m) => m.name === "KIDS MENSAL");
    expect(planoMensal).toMatchObject({ type: "PLANO_MENSAL", credits: null, durationDays: 30, price: 400 });

    const comCreditos = membershipsFixture.find((m) => m.name.includes("RPG 10 SESSÕES"));
    expect(comCreditos).toMatchObject({ type: "PACOTE_CREDITO", credits: 10 });
  });

  it("re-mapeia o JSON de membership exatamente como o HttpEvoClient faria, a partir do formato já achatado do fixture", () => {
    // O fixture salvo já é a saída mapeada; simula a entrada "crua" que a
    // gerou, no formato real confirmado (nameMembership/entries/duration).
    const bruto = { nameMembership: "Teste", entries: { entriesQuantity: 5 }, duration: 2, durationType: "Months", value: 199, idMembership: 1 };
    expect(mapEvoMembership(bruto)).toEqual({
      idMembership: 1,
      name: "Teste",
      type: "PACOTE_CREDITO",
      credits: 5,
      durationDays: 60,
      price: 199,
    });
  });

  it("employee: email vem de currentEmail/login e cargo de jobPosition (não email/role, que não existem)", () => {
    expect(employeesFixture.length).toBe(50);
    const cargosReais = [
      "DIRETOR",
      "GERENTE",
      "PROFESSOR",
      "FISIOTERAPEUTA",
      "RECEPÇÃO",
      "ESTACIONAMENTO",
      "FAXINA",
      "CONSULTOR DE VENDAS",
      "LOJA",
      "LANCHONETE",
      "NUTRICIONISTA",
      "ESTAGIÁRIO",
    ];
    const comCargo = employeesFixture.filter((e) => e.role);
    expect(comCargo.length).toBeGreaterThan(0);
    for (const e of comCargo) expect(cargosReais).toContain(e.role);

    const bruto = { idEmployee: 1, name: "Fulano", currentEmail: "fulano@example.com", jobPosition: "PROFESSOR" };
    expect(mapEvoEmployee(bruto)).toEqual({ idEmployee: 1, name: "Fulano", email: "fulano@example.com", role: "PROFESSOR" });
  });
});
