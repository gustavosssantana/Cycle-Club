import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: ["./src/test/global-setup.ts"],
    // Todos os testes de integracao compartilham um unico arquivo SQLite
    // (test.db) — roda sem paralelismo para evitar "database is locked".
    fileParallelism: false,
  },
});
