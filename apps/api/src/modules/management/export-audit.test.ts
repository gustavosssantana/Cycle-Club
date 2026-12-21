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
      name: "Admin Auditoria",
      email: `admin.auditoria.${uniqueSuffix()}@example.com`,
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

/**
 * SEGURANCA.md item A12 (LGPD): toda exportação de relatório tem que
 * ficar registrada na auditoria, pra rastrear extração de dados em massa.
 */
describe("exportação de relatórios registra auditoria (SEGURANCA.md item A12)", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /gestao/relatorios/pagamentos/exportar grava uma linha EXPORTAR na auditoria", async () => {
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

    const response = await app.inject({
      method: "GET",
      url: "/gestao/relatorios/pagamentos/exportar",
      cookies: { [SESSION_COOKIE]: cookie },
    });
    expect(response.statusCode).toBe(200);

    const registro = await prisma.auditLog.findFirst({
      where: { unitId: unit.id, action: "EXPORTAR", actorId: admin.id },
      orderBy: { createdAt: "desc" },
    });
    expect(registro).toBeTruthy();
    expect(registro?.description).toContain("Pagamentos");
  });
});
