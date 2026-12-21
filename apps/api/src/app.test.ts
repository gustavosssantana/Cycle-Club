import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.js";

describe("health check", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /health responde com status ok", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok", ambiente: "test" });
  });

  it("rota inexistente responde com erro padronizado", async () => {
    const response = await app.inject({ method: "GET", url: "/rota-que-nao-existe" });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({
      error: { code: "NAO_ENCONTRADO", message: "Rota nao encontrada." },
    });
  });

  it("devolve os cabeçalhos de segurança (SEGURANCA.md item A8)", async () => {
    const response = await app.inject({ method: "GET", url: "/health" });
    expect(response.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["referrer-policy"]).toBeTruthy();
    expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(response.headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
  });

  it("GET /docs (Swagger UI) continua funcionando com a CSP ligada", async () => {
    const response = await app.inject({ method: "GET", url: "/docs" });
    expect(response.statusCode).toBeLessThan(400);
  });
});
