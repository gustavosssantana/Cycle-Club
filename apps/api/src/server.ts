import { buildApp } from "./app.js";
import { env } from "./env.js";
import { startScheduler } from "./jobs/scheduler.js";

async function main() {
  const app = await buildApp();

  try {
    await app.listen({ port: env.API_PORT, host: "0.0.0.0" });
    app.log.info(`Cycle Club API rodando em http://localhost:${env.API_PORT} (docs em /docs)`);
    startScheduler();
    app.log.info("Agendador de automações iniciado.");
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void main();
