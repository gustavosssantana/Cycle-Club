import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../lib/prisma.js";
import { runJob } from "./job-runner.js";

/**
 * MELHORIAS.md Fase 1: trava contra duas execuções da mesma automação ao
 * mesmo tempo (antes não existia nenhuma) — e confirma que uma execução
 * "travada" (processo morto no meio, `Job` nunca chegou a SUCESSO/ERRO)
 * não bloqueia a automação pra sempre.
 */
describe("runJob — trava de execução concorrente", () => {
  // Cada teste cria/deixa linhas EXECUTANDO de propósito — limpa antes pra
  // um teste não contaminar o próximo (banco de teste compartilhado).
  beforeEach(async () => {
    await prisma.job.deleteMany({ where: { name: "LEMBRETE_AULA" } });
  });

  it("pula a chamada se já existe uma execução EXECUTANDO recente da mesma automação", async () => {
    await prisma.job.create({ data: { name: "LEMBRETE_AULA", status: "EXECUTANDO" } });

    const fn = vi.fn(async () => "rodou");
    await runJob("LEMBRETE_AULA", fn);

    expect(fn).not.toHaveBeenCalled();
  });

  it("ignora uma execução EXECUTANDO antiga (travada) e roda normalmente", async () => {
    await prisma.job.create({
      data: { name: "LEMBRETE_AULA", status: "EXECUTANDO", startedAt: new Date(Date.now() - 60 * 60_000) },
    });

    const fn = vi.fn(async () => "rodou");
    await runJob("LEMBRETE_AULA", fn);

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("roda normalmente quando não há nenhuma execução em andamento", async () => {
    const fn = vi.fn(async () => "rodou");
    await runJob("LEMBRETE_AULA", fn);

    expect(fn).toHaveBeenCalledTimes(1);
    const registro = await prisma.job.findFirst({ where: { name: "LEMBRETE_AULA" }, orderBy: { startedAt: "desc" } });
    expect(registro?.status).toBe("SUCESSO");
  });
});
