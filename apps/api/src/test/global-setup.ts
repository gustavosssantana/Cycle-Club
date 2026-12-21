import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Setup global do Vitest: garante variaveis de ambiente minimas para os
 * testes rodarem sem precisar de um .env real, usa um arquivo SQLite
 * separado do banco de desenvolvimento, e aplica as migrations nele antes
 * de qualquer teste rodar.
 */
export async function setup() {
  process.env.NODE_ENV = "test";
  process.env.DATABASE_URL ??= "file:./test.db";
  process.env.SESSION_SECRET ??= "segredo-de-teste-com-pelo-menos-32-caracteres";
  process.env.APP_URL ??= "http://localhost:3000";
  process.env.EVO_MODE ??= "mock";
  // Credenciais falsas só para HttpEvoClient.authHeader não falhar nos testes
  // que instanciam a classe diretamente (ex.: a trava de chamadas) — nunca
  // chegam a um `fetch` de verdade nesses testes.
  process.env.EVO_DNS ??= "teste";
  process.env.EVO_SECRET_KEY ??= "teste-nao-e-uma-chave-real";
  process.env.EVO_WEBHOOK_SECRET ??= "segredo-de-teste-do-webhook";
  process.env.MAIL_MODE ??= "dev";

  const apiRoot = path.resolve(__dirname, "../../");
  execSync("pnpm exec prisma migrate deploy", {
    cwd: apiRoot,
    env: process.env,
    stdio: "pipe",
  });
}
