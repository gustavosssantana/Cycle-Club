import { defineConfig } from "@playwright/test";

// MELHORIAS.md Fase 5: config do `pnpm e2e`. Sobe API + site sozinho (com
// DEV_SKIP_2FA, pro login rápido de teste funcionar) se ainda não estiverem
// no ar, e derruba os dois ao final — o próprio Playwright cuida disso via
// `webServer`, sem precisar reinventar spawn/kill manual como os scripts
// `scripts/*.mjs`.
const DEV_ENV = { NODE_ENV: "development", DEV_SKIP_2FA: "true" };

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false, // os testes de fluxo completo dependem de estado sequencial (reserva -> cancela -> presença)
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "pnpm --filter @cycle-club/api run dev",
      url: "http://localhost:3333/health",
      reuseExistingServer: true,
      timeout: 60_000,
      env: DEV_ENV,
    },
    {
      command: "pnpm --filter @cycle-club/web run dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 60_000,
      env: DEV_ENV,
    },
  ],
});
