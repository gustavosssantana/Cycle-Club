import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures, createTestMember, uniqueSuffix } from "../../test/fixtures.js";
import { hashPassword } from "../../lib/password.js";
import { SESSION_COOKIE } from "./session.js";
import { DEVICE_COOKIE } from "./device.js";

async function readLastCode(email: string): Promise<string> {
  const message = await prisma.emailMessage.findFirst({ where: { toEmail: email, template: "CODIGO_2FA" }, orderBy: { sentAt: "desc" } });
  const match = message?.bodyHtml.match(/\b(\d{6})\b/);
  if (!match) throw new Error("Código 2FA não encontrado.");
  return match[1];
}

/**
 * "Lembrar este aparelho por 30 dias" (EVO-CLIENTE.md, item 7) — cobre o
 * fluxo feliz (pula 2FA no mesmo navegador), as duas formas de revogar
 * (pelo próprio aluno e pela gestão) e a checagem de segurança (o cookie
 * de um aluno não pode pular o 2FA de outro).
 */
describe("lembrar aparelho (sem 2FA por 30 dias)", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  async function loginCompleto(member: { email: string }, lembrarAparelho: boolean) {
    const login = await app.inject({ method: "POST", url: "/auth/aluno/login", payload: { email: member.email, senha: "Senha123!" } });
    const codigo = await readLastCode(member.email);
    return app.inject({
      method: "POST",
      url: "/auth/verificar-2fa",
      payload: { loginTicketId: login.json().loginTicketId, codigo, lembrarAparelho },
    });
  }

  it("com 'lembrar aparelho', o próximo login no mesmo navegador pula o 2FA", async () => {
    const { member1 } = await createBasicFixtures();

    const primeiroLogin = await loginCompleto(member1, true);
    expect(primeiroLogin.statusCode).toBe(200);
    const deviceCookie = primeiroLogin.cookies.find((c) => c.name === DEVICE_COOKIE);
    expect(deviceCookie).toBeTruthy();

    const segundoLogin = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "Senha123!" },
      cookies: { [DEVICE_COOKIE]: deviceCookie!.value },
    });
    expect(segundoLogin.statusCode).toBe(200);
    expect(segundoLogin.json().pulou2fa).toBe(true);
    expect(segundoLogin.json().role).toBe("ALUNO");

    const cookie = segundoLogin.cookies.find((c) => c.name === SESSION_COOKIE);
    const me = await app.inject({ method: "GET", url: "/auth/me", cookies: { [SESSION_COOKIE]: cookie!.value } });
    expect(me.statusCode).toBe(200);
  });

  it("sem 'lembrar aparelho', o próximo login continua exigindo 2FA", async () => {
    const { member1 } = await createBasicFixtures();

    await loginCompleto(member1, false);

    const segundoLogin = await app.inject({ method: "POST", url: "/auth/aluno/login", payload: { email: member1.email, senha: "Senha123!" } });
    expect(segundoLogin.json().pulou2fa).toBe(false);
    expect(segundoLogin.json().loginTicketId).toBeTruthy();
  });

  it("o cookie de aparelho lembrado de um aluno não pula o 2FA de outro aluno", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const member2 = await createTestMember(unit.id, { senha: "Senha123!" });

    const primeiroLogin = await loginCompleto(member1, true);
    const deviceCookie = primeiroLogin.cookies.find((c) => c.name === DEVICE_COOKIE)!.value;

    const loginDoOutro = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member2.email, senha: "Senha123!" },
      cookies: { [DEVICE_COOKIE]: deviceCookie },
    });
    expect(loginDoOutro.json().pulou2fa).toBe(false);
  });

  it("'sair de todos os aparelhos' revoga o lembrete e exige 2FA de novo", async () => {
    const { member1 } = await createBasicFixtures();

    const primeiroLogin = await loginCompleto(member1, true);
    const deviceCookie = primeiroLogin.cookies.find((c) => c.name === DEVICE_COOKIE)!.value;
    const sessionCookie = primeiroLogin.cookies.find((c) => c.name === SESSION_COOKIE)!.value;

    const sairDeTodos = await app.inject({
      method: "POST",
      url: "/auth/dispositivos/sair-de-todos",
      cookies: { [SESSION_COOKIE]: sessionCookie },
    });
    expect(sairDeTodos.statusCode).toBe(200);

    const loginDepois = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "Senha123!" },
      cookies: { [DEVICE_COOKIE]: deviceCookie },
    });
    expect(loginDepois.json().pulou2fa).toBe(false);
  });

  it("gestão também consegue revogar os aparelhos lembrados de um aluno", async () => {
    const { unit, member1 } = await createBasicFixtures();
    const admin = await prisma.staffUser.create({
      data: {
        unitId: unit.id,
        evoEmployeeId: uniqueSuffix(),
        name: "Admin Teste",
        email: `admin.revoga.${uniqueSuffix()}@example.com`,
        passwordHash: await hashPassword("Admin123!"),
        role: "ADMIN",
      },
    });

    const primeiroLogin = await loginCompleto(member1, true);
    const deviceCookie = primeiroLogin.cookies.find((c) => c.name === DEVICE_COOKIE)!.value;

    const loginAdmin = await app.inject({ method: "POST", url: "/auth/gestao/login", payload: { email: admin.email, senha: "Admin123!" } });
    const codigoAdmin = await readLastCode(admin.email);
    const verifyAdmin = await app.inject({
      method: "POST",
      url: "/auth/verificar-2fa",
      payload: { loginTicketId: loginAdmin.json().loginTicketId, codigo: codigoAdmin },
    });
    const adminSessionCookie = verifyAdmin.cookies.find((c) => c.name === SESSION_COOKIE)!.value;

    const revogar = await app.inject({
      method: "POST",
      url: `/gestao/alunos/${member1.id}/revogar-aparelhos`,
      cookies: { [SESSION_COOKIE]: adminSessionCookie },
    });
    expect(revogar.statusCode).toBe(200);

    const loginDepois = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "Senha123!" },
      cookies: { [DEVICE_COOKIE]: deviceCookie },
    });
    expect(loginDepois.json().pulou2fa).toBe(false);
  });
});
