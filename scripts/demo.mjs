#!/usr/bin/env node
// SEGURANCA.md secao C: "pnpm demo" - reseta o banco com dados de demonstracao
// bonitos e realistas, forca EVO_MODE=mock, e sobe API + site acessiveis na
// rede local (pro Gustavo apresentar pra cliente no tablet).
//
// Unico item desta revisao que CRIA funcionalidade nova (o resto e so
// correcao de seguranca) - e explicitamente permitido pelo proprio
// SEGURANCA.md.

import { networkInterfaces } from "node:os";
import { spawn, spawnSync, execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

// Nunca em produção - mesmo se alguém rodar "NODE_ENV=production pnpm demo"
// por engano, o modo demonstração não ativa.
if (process.env.NODE_ENV === "production") {
  console.error("\n[demo] Modo demonstração NUNCA roda com NODE_ENV=production. Abortando.\n");
  process.exit(1);
}

function lanIp() {
  for (const ifaces of Object.values(networkInterfaces())) {
    for (const iface of ifaces ?? []) {
      if (iface.family === "IPv4" && !iface.internal) return iface.address;
    }
  }
  return null;
}

const ip = lanIp();
if (!ip) {
  console.error("\n[demo] Não encontrei um endereço de rede local (Wi-Fi/Ethernet). Conecte o notebook numa rede e tente de novo.\n");
  process.exit(1);
}

const demoEnv = {
  ...process.env,
  NODE_ENV: "development",
  EVO_MODE: "mock",
  DEV_SKIP_2FA: "true",
  APP_URL: `http://${ip}:3000`,
  NEXT_PUBLIC_API_URL: `http://${ip}:3333`,
  NEXT_PUBLIC_DEMO_MODE: "true",
};

function run(command, args, label) {
  console.log(`[demo] ${label}...`);
  const result = spawnSync(command, args, { cwd: repoRoot, env: demoEnv, stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`\n[demo] Falhou: ${label}.\n`);
    process.exit(result.status ?? 1);
  }
}

run("pnpm", ["--filter", "@cycle-club/api", "exec", "prisma", "migrate", "reset", "--force"], "Resetando o banco");
run("pnpm", ["--filter", "@cycle-club/api", "run", "seed"], "Gerando dados de demonstração (alunos, grade, conquistas, financeiro)");

console.log("\n==========================================================");
console.log("  MODO DEMONSTRAÇÃO — dados de exemplo, não é o sistema real");
console.log("==========================================================");
console.log(`  No tablet (mesma rede Wi-Fi, ou conectado no roteador/hotspot`);
console.log(`  deste notebook), abra:\n`);
console.log(`      http://${ip}:3000\n`);
console.log("  Os 4 botões de entrada rápida (aluno/professor/admin/financeiro)");
console.log("  aparecem na tela de login, sem precisar de senha nem código.");
console.log("==========================================================\n");

// `next dev` já escuta em todas as interfaces de rede por padrão (não
// precisa de -H) — só a API é explícita (`host: "0.0.0.0"` em server.ts).
const api = spawn("pnpm", ["--filter", "@cycle-club/api", "run", "dev"], { cwd: repoRoot, env: demoEnv, stdio: "inherit", shell: true });
const web = spawn("pnpm", ["--filter", "@cycle-club/web", "run", "dev"], { cwd: repoRoot, env: demoEnv, stdio: "inherit", shell: true });

/** No Windows, `spawn(..., {shell:true})` cria um cmd.exe intermediário — `.kill()` nele não mata os processos filhos (pnpm, node). `taskkill /T` mata a árvore inteira. */
function matarArvoreDeProcessos(proc) {
  if (!proc?.pid) return;
  if (process.platform === "win32") {
    try {
      execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: "ignore" });
    } catch {
      // processo já pode ter terminado sozinho — tudo bem.
    }
  } else {
    proc.kill();
  }
}

function shutdown() {
  matarArvoreDeProcessos(api);
  matarArvoreDeProcessos(web);
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
