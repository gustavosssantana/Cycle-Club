import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../../app.js";
import { createBasicFixtures } from "../../test/fixtures.js";

/**
 * SEGURANCA.md item A7: a conta já trava sozinha depois de 5 tentativas
 * erradas, mas isso é POR CONTA — sem limite por IP, dava pra tentar senha
 * em várias contas diferentes sem parar. App isolado (próprio) pra não
 * disputar o mesmo orçamento de tentativas com os outros arquivos de teste.
 */
describe("limite de tentativas por IP (SEGURANCA.md item A7)", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("bloqueia POST /auth/aluno/login depois de muitas tentativas rápidas, mesmo trocando de conta", async () => {
    const { member1, member2 } = await createBasicFixtures();
    const contas = [member1.email, member2.email];

    let ultimaResposta;
    for (let i = 0; i < 11; i++) {
      ultimaResposta = await app.inject({
        method: "POST",
        url: "/auth/aluno/login",
        payload: { email: contas[i % contas.length], senha: "senha-errada" },
      });
    }
    expect(ultimaResposta!.statusCode).toBe(429);
  });

  it("bloqueia POST /experimental/agendar (rota pública) depois de muitas tentativas rápidas", async () => {
    const { session } = await createBasicFixtures();

    let ultimaResposta;
    for (let i = 0; i < 6; i++) {
      ultimaResposta = await app.inject({
        method: "POST",
        url: "/experimental/agendar",
        payload: { nome: "Visitante", email: `visitante${i}@example.com`, telefone: "11988887777", sessionId: session.id },
      });
    }
    expect(ultimaResposta!.statusCode).toBe(429);
  });
});
