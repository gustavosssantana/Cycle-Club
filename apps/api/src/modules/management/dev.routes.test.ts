import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { hashPassword } from "../../lib/password.js";
import { createTestUnit, uniqueSuffix } from "../../test/fixtures.js";
import { SESSION_COOKIE } from "../auth/session.js";

async function criarAdmin(unitId: string) {
  return prisma.staffUser.create({
    data: {
      unitId,
      evoEmployeeId: uniqueSuffix(),
      name: "Admin Dev",
      email: `admin.dev.${uniqueSuffix()}@example.com`,
      passwordHash: await hashPassword("Admin123!"),
      role: "ADMIN",
    },
  });
}

async function readLastCode(email: string): Promise<string> {
  const message = await prisma.emailMessage.findFirst({ where: { toEmail: email, template: "CODIGO_2FA" }, orderBy: { sentAt: "desc" } });
  const match = message?.bodyHtml.match(/\b(\d{6})\b/);
  if (!match) throw new Error("Código 2FA não encontrado.");
  return match[1];
}

describe("rotas de dev (NODE_ENV)", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("respondem 404 quando NODE_ENV não é development (como em teste)", async () => {
    const unit = await createTestUnit();
    const admin = await criarAdmin(unit.id);

    const login = await app.inject({ method: "POST", url: "/auth/gestao/login", payload: { email: admin.email, senha: "Admin123!" } });
    const codigo = await readLastCode(admin.email);
    const verify = await app.inject({
      method: "POST",
      url: "/auth/verificar-2fa",
      payload: { loginTicketId: login.json().loginTicketId, codigo },
    });
    const cookie = verify.cookies.find((c) => c.name === SESSION_COOKIE)!.value;

    const response = await app.inject({ method: "GET", url: "/gestao/dev/jobs", cookies: { [SESSION_COOKIE]: cookie } });
    expect(response.statusCode).toBe(404);
  });
});
