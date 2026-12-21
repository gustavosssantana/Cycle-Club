import { afterEach, beforeAll, afterAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../lib/password.js";
import { env } from "../../env.js";
import { createTestUnit, uniqueSuffix } from "../../test/fixtures.js";
import { SESSION_COOKIE } from "./session.js";

/**
 * Atalho de login sem 2FA (EVO.md, Etapa 5) — a guarda tem que exigir
 * NODE_ENV=development E DEV_SKIP_2FA=true AO MESMO TEMPO. Testamos as
 * três combinações possíveis para garantir que nenhuma delas sozinha
 * libera o atalho, e que em produção (ou em teste, que roda com
 * NODE_ENV=test) o 2FA continua obrigatório mesmo que alguém ligue
 * DEV_SKIP_2FA por engano.
 */
describe("atalho de login sem 2FA (DEV_SKIP_2FA)", () => {
  let app: FastifyInstance;
  const nodeEnvOriginal = env.NODE_ENV;
  const devSkipOriginal = env.DEV_SKIP_2FA;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterEach(() => {
    env.NODE_ENV = nodeEnvOriginal;
    env.DEV_SKIP_2FA = devSkipOriginal;
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /auth/dev/disponivel diz 'não disponível' fora de development (como em teste)", async () => {
    const response = await app.inject({ method: "GET", url: "/auth/dev/disponivel" });
    expect(response.statusCode).toBe(200);
    expect(response.json().disponivel).toBe(false);
  });

  it("bloqueado (404) quando DEV_SKIP_2FA=true mas NODE_ENV não é development", async () => {
    env.DEV_SKIP_2FA = true;
    // env.NODE_ENV continua "test" (o valor real do processo de teste).

    const disponivel = await app.inject({ method: "GET", url: "/auth/dev/disponivel" });
    expect(disponivel.json().disponivel).toBe(false);

    const response = await app.inject({ method: "POST", url: "/auth/dev/login-rapido", payload: { papel: "ALUNO" } });
    expect(response.statusCode).toBe(404);
  });

  it("bloqueado (404) quando NODE_ENV=development mas DEV_SKIP_2FA=false", async () => {
    env.NODE_ENV = "development";
    env.DEV_SKIP_2FA = false;

    const disponivel = await app.inject({ method: "GET", url: "/auth/dev/disponivel" });
    expect(disponivel.json().disponivel).toBe(false);

    const response = await app.inject({ method: "POST", url: "/auth/dev/login-rapido", payload: { papel: "ALUNO" } });
    expect(response.statusCode).toBe(404);
  });

  it("libera e cria sessão de verdade só quando as duas condições são verdadeiras", async () => {
    const unit = await createTestUnit();
    const n = uniqueSuffix();
    // O e-mail é fixo de propósito (é o que `loginRapidoDev` procura para o
    // papel ALUNO) — upsert em vez de create, para rodar várias vezes no
    // mesmo banco de teste sem colidir com a execução anterior.
    const member = await prisma.member.upsert({
      where: { email: "pedro.teste@cycleclub.com.br" },
      update: {},
      create: {
        unitId: unit.id,
        evoMemberId: n,
        name: "Pedro Teste",
        email: "pedro.teste@cycleclub.com.br",
        passwordHash: await hashPassword("Aluno123!"),
        birthDate: new Date(1990, 0, 1),
        referralCode: `REF${n}`,
      },
    });

    env.NODE_ENV = "development";
    env.DEV_SKIP_2FA = true;

    const disponivel = await app.inject({ method: "GET", url: "/auth/dev/disponivel" });
    expect(disponivel.json().disponivel).toBe(true);

    const response = await app.inject({ method: "POST", url: "/auth/dev/login-rapido", payload: { papel: "ALUNO" } });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ role: "ALUNO", nome: member.name, email: member.email, temaPreferido: null });

    const cookie = response.cookies.find((c) => c.name === SESSION_COOKIE);
    expect(cookie).toBeTruthy();

    const me = await app.inject({ method: "GET", url: "/auth/me", cookies: { [SESSION_COOKIE]: cookie!.value } });
    expect(me.statusCode).toBe(200);
    expect(me.json().role).toBe("ALUNO");
  });
});
