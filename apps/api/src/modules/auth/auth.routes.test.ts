import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { createBasicFixtures, createTestTeacher, createTestUnit } from "../../test/fixtures.js";
import { SESSION_COOKIE } from "./session.js";

async function readLastCode(email: string): Promise<string> {
  const message = await prisma.emailMessage.findFirst({
    where: { toEmail: email, template: "CODIGO_2FA" },
    orderBy: { sentAt: "desc" },
  });
  const match = message?.bodyHtml.match(/\b(\d{6})\b/);
  if (!match) throw new Error("Código 2FA não encontrado na Caixa de e-mails (dev).");
  return match[1];
}

describe("fluxo de autenticação", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("aluno: senha errada é rejeitada", async () => {
    const { member1 } = await createBasicFixtures();
    const response = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "senha-errada" },
    });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe("CREDENCIAIS_INVALIDAS");
  });

  it("aluno: login completo (senha + 2FA) cria sessão, /auth/me funciona e logout revoga", async () => {
    const { member1 } = await createBasicFixtures();

    const loginResponse = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "Senha123!" },
    });
    expect(loginResponse.statusCode).toBe(200);
    const { loginTicketId } = loginResponse.json();

    const codigo = await readLastCode(member1.email);

    const verifyResponse = await app.inject({
      method: "POST",
      url: "/auth/verificar-2fa",
      payload: { loginTicketId, codigo },
    });
    expect(verifyResponse.statusCode).toBe(200);
    expect(verifyResponse.json().role).toBe("ALUNO");

    const cookie = verifyResponse.cookies.find((c) => c.name === SESSION_COOKIE);
    expect(cookie).toBeTruthy();

    const meResponse = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [SESSION_COOKIE]: cookie!.value },
    });
    expect(meResponse.statusCode).toBe(200);
    expect(meResponse.json()).toEqual({ role: "ALUNO", nome: member1.name, email: member1.email, temaPreferido: null });

    const logoutResponse = await app.inject({
      method: "POST",
      url: "/auth/logout",
      cookies: { [SESSION_COOKIE]: cookie!.value },
    });
    expect(logoutResponse.statusCode).toBe(200);

    const meAfterLogout = await app.inject({
      method: "GET",
      url: "/auth/me",
      cookies: { [SESSION_COOKIE]: cookie!.value },
    });
    expect(meAfterLogout.statusCode).toBe(401);
  });

  it("codigo 2FA errado 5 vezes bloqueia na 6a tentativa", async () => {
    const { member1 } = await createBasicFixtures();
    const loginResponse = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "Senha123!" },
    });
    const { loginTicketId } = loginResponse.json();

    for (let i = 0; i < 5; i++) {
      const wrong = await app.inject({
        method: "POST",
        url: "/auth/verificar-2fa",
        payload: { loginTicketId, codigo: "000000" },
      });
      expect(wrong.statusCode).toBe(422);
      expect(wrong.json().error.code).toBe("CODIGO_2FA_INVALIDO");
    }

    const blocked = await app.inject({
      method: "POST",
      url: "/auth/verificar-2fa",
      payload: { loginTicketId, codigo: "000000" },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe("LIMITE_EXCEDIDO");
  });

  it("senha errada 5 vezes bloqueia a 6a tentativa, mesmo com a senha certa", async () => {
    const { member1 } = await createBasicFixtures();

    for (let i = 0; i < 5; i++) {
      const wrong = await app.inject({
        method: "POST",
        url: "/auth/aluno/login",
        payload: { email: member1.email, senha: "senha-errada" },
      });
      expect(wrong.statusCode).toBe(401);
    }

    const blocked = await app.inject({
      method: "POST",
      url: "/auth/aluno/login",
      payload: { email: member1.email, senha: "Senha123!" },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe("LIMITE_EXCEDIDO");
  });

  it("professor nao consegue entrar pela porta da gestao", async () => {
    const unit = await createTestUnit();
    const teacher = await createTestTeacher(unit.id);

    const response = await app.inject({
      method: "POST",
      url: "/auth/gestao/login",
      payload: { email: teacher.email, senha: "Teste123!" },
    });
    expect(response.statusCode).toBe(401);
  });

  it("professor consegue entrar pela porta do professor", async () => {
    const unit = await createTestUnit();
    const teacher = await createTestTeacher(unit.id);

    const loginResponse = await app.inject({
      method: "POST",
      url: "/auth/professor/login",
      payload: { email: teacher.email, senha: "Teste123!" },
    });
    expect(loginResponse.statusCode).toBe(200);

    const codigo = await readLastCode(teacher.email);
    const verifyResponse = await app.inject({
      method: "POST",
      url: "/auth/verificar-2fa",
      payload: { loginTicketId: loginResponse.json().loginTicketId, codigo },
    });
    expect(verifyResponse.statusCode).toBe(200);
    expect(verifyResponse.json().role).toBe("PROFESSOR");
  });
});
