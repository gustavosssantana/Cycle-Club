#!/usr/bin/env node
// Demo ONLINE: igual ao `pnpm demo`, mas gera um link público (https) pelo
// Cloudflare Tunnel grátis, sem conta e sem cartão. O PC fica ligado em casa
// rodando isto; o tablet abre o link de qualquer lugar.
//
// - Dados 100% fictícios (EVO_MODE=mock, e-mail só na caixa dev).
// - Site em modo produção (next build + next start) para funcionar bem por
//   um domínio externo; a API fica só no próprio PC (127.0.0.1:3333) e o site
//   repassa as chamadas para ela pelo proxy /api-proxy (sem expor a API).
// - Ctrl+C encerra tudo (site, API e túnel). O link deixa de funcionar.

import { spawn, spawnSync, execSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const isWin = process.platform === "win32";

if (process.env.NODE_ENV === "production") {
  console.error("\n[demo-online] Nunca roda com NODE_ENV=production. Abortando.\n");
  process.exit(1);
}

function acharCloudflared() {
  try {
    const out = execSync(isWin ? "where cloudflared" : "command -v cloudflared", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .split(/\r?\n/)
      .find(Boolean);
    if (out) return out.trim();
  } catch {}
  const candidatos = [
    "C:\\Program Files (x86)\\cloudflared\\cloudflared.exe",
    "C:\\Program Files\\cloudflared\\cloudflared.exe",
    path.join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Links", "cloudflared.exe"),
  ];
  return candidatos.find((p) => p && existsSync(p)) ?? null;
}

const cloudflared = acharCloudflared();
if (!cloudflared) {
  console.error("\n[demo-online] Não achei o cloudflared. Rode o DEMO-ONLINE.cmd (ele instala) ou:");
  console.error("    winget install --id Cloudflare.cloudflared -e\n");
  process.exit(1);
}

const filhos = [];
function matar(proc) {
  if (!proc?.pid) return;
  try {
    if (isWin) execSync(`taskkill /PID ${proc.pid} /T /F`, { stdio: "ignore" });
    else process.kill(-proc.pid, "SIGTERM");
  } catch {}
}
function encerrar(codigo = 0) {
  for (const p of filhos) matar(p);
  process.exit(codigo);
}
process.on("SIGINT", () => encerrar(0));
process.on("SIGTERM", () => encerrar(0));

function run(command, args, label, env) {
  console.log(`[demo-online] ${label}...`);
  const r = spawnSync(command, args, { cwd: repoRoot, env, stdio: "inherit", shell: true });
  if (r.status !== 0) {
    console.error(`\n[demo-online] Falhou: ${label}.\n`);
    encerrar(r.status ?? 1);
  }
}

// 1) Abre o túnel primeiro para saber o endereço público.
console.log("[demo-online] Abrindo o link público (Cloudflare)...");
const tunel = spawn(`"${cloudflared}"`, ["tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:3000"], {
  cwd: repoRoot,
  shell: true,
  stdio: ["ignore", "pipe", "pipe"],
});
filhos.push(tunel);

const urlPublica = await new Promise((resolve) => {
  const timer = setTimeout(() => resolve(null), 90_000);
  const ler = (buf) => {
    const m = buf.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m) {
      clearTimeout(timer);
      resolve(m[0]);
    }
  };
  tunel.stdout.on("data", ler);
  tunel.stderr.on("data", ler);
});
if (!urlPublica) {
  console.error("\n[demo-online] O Cloudflare não devolveu o link em 90s. Confira a internet e rode de novo.\n");
  encerrar(1);
}

const apiEnv = {
  ...process.env,
  NODE_ENV: "development",
  EVO_MODE: "mock",
  MAIL_MODE: "dev",
  DEV_SKIP_2FA: "true",
  APP_URL: urlPublica,
};
const webEnv = {
  ...process.env,
  NEXT_PUBLIC_API_URL: "/api-proxy",
  API_PROXY_TARGET: "http://127.0.0.1:3333",
  NEXT_PUBLIC_DEMO_MODE: "true",
};
delete webEnv.NODE_ENV;

// 2) Banco com dados de demonstração.
run("pnpm", ["--filter", "@cycle-club/api", "exec", "prisma", "migrate", "reset", "--force"], "Resetando o banco de demonstração", apiEnv);
run("pnpm", ["--filter", "@cycle-club/api", "run", "seed"], "Gerando dados de demonstração", apiEnv);

// 3) API só no próprio PC.
const api = spawn("pnpm", ["--filter", "@cycle-club/api", "run", "dev"], { cwd: repoRoot, env: apiEnv, stdio: "inherit", shell: true });
filhos.push(api);

// 4) Site em modo produção (o link externo funciona melhor assim).
run("pnpm", ["--filter", "@cycle-club/web", "run", "build"], "Montando o site (leva 1 a 3 minutos)", webEnv);
const web = spawn("pnpm", ["--filter", "@cycle-club/web", "run", "start"], { cwd: repoRoot, env: webEnv, stdio: "inherit", shell: true });
filhos.push(web);

setTimeout(() => {
  console.log("\n==============================================================");
  console.log("  DEMO ONLINE NO AR — dados de exemplo, não é o sistema real");
  console.log("==============================================================");
  console.log("  Abra no tablet (de qualquer lugar):\n");
  console.log(`      ${urlPublica}\n`);
  console.log("  Na tela de login aparecem os botões de entrada rápida");
  console.log("  (aluno / professor / admin / financeiro).");
  console.log("  NÃO feche esta janela nem desligue o PC durante a reunião.");
  console.log("  Para encerrar: Ctrl+C.");
  console.log("==============================================================\n");
}, 8_000);

api.on("exit", (c) => { console.error(`[demo-online] A API parou (código ${c}).`); encerrar(1); });
web.on("exit", (c) => { console.error(`[demo-online] O site parou (código ${c}).`); encerrar(1); });
tunel.on("exit", (c) => { console.error(`[demo-online] O link público caiu (código ${c}). Rode de novo.`); encerrar(1); });
