import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, ERROR_CODES } from "@cycle-club/shared";
import { prisma } from "../lib/prisma.js";
import { env } from "../env.js";
import { chamadasEvoHoje, chamadasEvoNoMes, HttpEvoClient } from "./http-evo-client.js";

/**
 * Trava diária de chamadas ao EVO real (EVO.md, Etapa 1) — o plano do
 * cliente é gratuito (100/dia) e dividido com outras 3 integrações, então
 * testamos que a trava bloqueia de verdade ANTES de chamar a rede, e que
 * ela conta certo (fuso de São Paulo, só o dia de hoje).
 */
describe("HttpEvoClient — trava diária de chamadas", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await prisma.evoCallLog.deleteMany();
    fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => [] }) as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("permite chamadas até o limite diário e bloqueia a partir dele, sem chamar a rede", async () => {
    const client = new HttpEvoClient();

    // Preenche a cota quase até o limite com linhas de hoje já existentes.
    const faltamUma = env.EVO_DAILY_LIMIT - 1;
    await prisma.evoCallLog.createMany({
      data: Array.from({ length: faltamUma }, () => ({ method: "GET", path: "/teste" })),
    });
    expect(await chamadasEvoHoje()).toBe(faltamUma);

    // Esta ainda deve passar (é a última da cota) e de fato chamar a rede.
    await client.listUnavailableSpots(1, "2027-01-01");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await chamadasEvoHoje()).toBe(env.EVO_DAILY_LIMIT);

    // Esta deve ser bloqueada ANTES de chamar a rede — fetch não dispara de novo.
    // Data diferente da primeira chamada de propósito: `listUnavailableSpots`
    // agora tem cache (Etapa 4), então repetir os mesmos parâmetros batia no
    // cache em vez de testar a trava.
    await expect(client.listUnavailableSpots(1, "2027-01-02")).rejects.toThrow(/Limite diário/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("não conta chamadas de ontem no limite de hoje", async () => {
    const ontem = new Date(Date.now() - 2 * 24 * 60 * 60_000);
    await prisma.evoCallLog.createMany({
      data: Array.from({ length: env.EVO_DAILY_LIMIT }, () => ({ method: "GET", path: "/teste", createdAt: ontem })),
    });

    expect(await chamadasEvoHoje()).toBe(0);

    const client = new HttpEvoClient();
    await client.listUnavailableSpots(1, "2027-01-01");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("conta chamadas de ontem (mesmo mês) no contador mensal, mas não de 2 meses atrás (OPCAO-B.md item 8)", async () => {
    const ontem = new Date(Date.now() - 24 * 60 * 60_000);
    const doisMesesAtras = new Date(Date.now() - 62 * 24 * 60 * 60_000);
    await prisma.evoCallLog.createMany({
      data: [
        { method: "GET", path: "/teste", createdAt: ontem },
        { method: "GET", path: "/teste", createdAt: doisMesesAtras },
      ],
    });

    // beforeEach limpa EvoCallLog por completo, então o único registro
    // "deste mês" é o de ontem (a não ser que o teste rode no dia 1º).
    expect(await chamadasEvoNoMes()).toBe(1);
  });
});

/**
 * Cache do mapa da sala (EVO.md, Etapa 4) — o aluno escolhendo bike bate
 * `listUnavailableSpots` a cada clique; sem cache, isso chamaria o EVO real
 * a cada clique (o que o EVO.md proíbe). Confirma que a 2a consulta com os
 * mesmos parâmetros não chama a rede, e que reservar/cancelar invalida o
 * cache daquela aula.
 */
describe("HttpEvoClient — cache do mapa da sala", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await prisma.evoCallLog.deleteMany();
    fetchMock = vi.fn(async (_url: string, init?: { method?: string }) => {
      if (init?.method === "POST") return { ok: true, status: 200, json: async () => ({ idBooking: 123 }) } as unknown as Response;
      return { ok: true, status: 200, json: async () => [] } as unknown as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("não chama a rede de novo dentro do TTL, mas chama depois de reservar (invalida o cache)", async () => {
    const client = new HttpEvoClient();

    await client.listUnavailableSpots(1, "2027-01-01");
    await client.listUnavailableSpots(1, "2027-01-01");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await client.book(1, "2027-01-01", 5, 999);
    await client.listUnavailableSpots(1, "2027-01-01");
    expect(fetchMock).toHaveBeenCalledTimes(3); // book + listUnavailableSpots (cache invalidado)
  });
});

/**
 * MELHORIAS.md Fase 7 item 3: `createMember` tenta a chamada real (em vez
 * de recusar sem tentar) e traduz uma recusa por falta de permissão (401/
 * 403) num erro específico e acionável — diferente de qualquer outro erro
 * (rede, dado inválido), que deve continuar passando normal.
 */
describe("HttpEvoClient — createMember e a permissão 'Cliente – Edição'", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await prisma.evoCallLog.deleteMany();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("traduz 403 (sem a permissão) num erro EVO_PERMISSAO_FALTANDO claro", async () => {
    fetchMock = vi.fn(async () => ({ ok: false, status: 403, statusText: "Forbidden", text: async () => "" }) as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpEvoClient();

    await expect(
      client.createMember({ name: "Teste", email: "teste@example.com", cpf: "11122233344", phone: "11999990000", birthDate: "1990-01-01" }),
    ).rejects.toMatchObject({ code: ERROR_CODES.EVO_PERMISSAO_FALTANDO });
  });

  it("não confunde outro erro (ex.: 500) com falta de permissão", async () => {
    fetchMock = vi.fn(
      async () => ({ ok: false, status: 500, statusText: "Internal Server Error", text: async () => "" }) as unknown as Response,
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpEvoClient();

    const erro = await client
      .createMember({ name: "Teste", email: "teste@example.com", cpf: "11122233344", phone: "11999990000", birthDate: "1990-01-01" })
      .catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(AppError);
    expect((erro as AppError).code).not.toBe(ERROR_CODES.EVO_PERMISSAO_FALTANDO);
  });

  it("funciona normalmente quando a permissão existe (resposta 200)", async () => {
    fetchMock = vi.fn(
      async () =>
        ({
          ok: true,
          status: 200,
          text: async () => "",
          json: async () => ({ idMember: 123456, name: "Teste", email: "teste@example.com" }),
        }) as unknown as Response,
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpEvoClient();

    const criado = await client.createMember({
      name: "Teste",
      email: "teste@example.com",
      cpf: "11122233344",
      phone: "11999990000",
      birthDate: "1990-01-01",
    });
    expect(criado.idMember).toBe(123456);
  });
});
