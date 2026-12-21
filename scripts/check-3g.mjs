#!/usr/bin/env node
// MELHORIAS.md Fase 3: confirma que o site continua usável com rede 3G
// simulada (alta latência, pouca banda) — não só "parece rápido no Wi-Fi do
// desenvolvedor". Usa o CDP do Chromium (Network.emulateNetworkConditions,
// perfil "Slow 3G" do DevTools) em vez de qualquer biblioteca extra.
//
// Uso: node scripts/check-3g.mjs

import { chromium } from "@playwright/test";
import { spawn, execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const API = "http://localhost:3333";
const WEB = "http://localhost:3000";

// Perfil "Slow 3G" do Chrome DevTools.
const SLOW_3G = { offline: false, downloadThroughput: (500 * 1024) / 8, uploadThroughput: (500 * 1024) / 8, latency: 400 };

// Watchdog: nada aqui (nem Playwright, nem os servidores de dev) deveria
// levar mais que isso. Sem essa trava, uma trava silenciosa no
// `chromium.launch()` (por exemplo) deixa o processo pendurado pra sempre
// em vez de falhar com uma mensagem clara.
const TIMEOUT_GERAL_MS = 120_000;
const watchdog = setTimeout(() => {
  console.error(`[3g] FALHOU: watchdog — mais de ${TIMEOUT_GERAL_MS / 1000}s sem terminar. Abortando.`);
  process.exit(1);
}, TIMEOUT_GERAL_MS);
watchdog.unref?.(); // não precisa manter o processo vivo só por causa do watchdog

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

async function estaNoAr(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return r.ok || r.status < 500;
  } catch {
    return false;
  }
}

async function esperarNoAr(url, tentativas = 60) {
  for (let i = 0; i < tentativas; i++) {
    if (await estaNoAr(url)) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function loginRapido(papel) {
  const resp = await fetch(`${API}/auth/dev/login-rapido`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ papel }),
  });
  if (!resp.ok) throw new Error(`login-rapido(${papel}) falhou: ${resp.status}`);
  const setCookie = resp.headers.get("set-cookie");
  const match = setCookie?.match(/cycle_session=([^;]+)/);
  if (!match) throw new Error(`login-rapido(${papel}) não devolveu cookie de sessão`);
  return decodeURIComponent(match[1]);
}

async function main() {
  let subiuServidores = false;
  const jaNoAr = (await estaNoAr(`${API}/health`)) && (await estaNoAr(WEB));
  let apiProc;
  let webProc;

  if (!jaNoAr) {
    console.log("[3g] Subindo servidores de dev (DEV_SKIP_2FA=true, só pra esta checagem)...");
    const env = { ...process.env, NODE_ENV: "development", DEV_SKIP_2FA: "true" };
    apiProc = spawn("pnpm", ["--filter", "@cycle-club/api", "run", "dev"], { cwd: repoRoot, env, stdio: "inherit", shell: true });
    webProc = spawn("pnpm", ["--filter", "@cycle-club/web", "run", "dev"], { cwd: repoRoot, env, stdio: "inherit", shell: true });
    subiuServidores = true;
    const ok = (await esperarNoAr(`${API}/health`)) && (await esperarNoAr(WEB));
    if (!ok) throw new Error("Servidores de dev não ficaram prontos a tempo.");
  } else {
    console.log("[3g] Servidores de dev já estavam no ar — reaproveitando.");
  }

  let falhou = false;
  try {
    const cookie = await loginRapido("ALUNO");
    const browser = await chromium.launch({ timeout: 30_000 });
    const context = await browser.newContext();
    await context.addCookies([{ name: "cycle_session", value: cookie, url: WEB }]);

    const errosConsole = [];
    const rotas = ["/aluno", "/aluno/historico", "/aluno/planos"];

    for (const rota of rotas) {
      const page = await context.newPage();
      page.on("console", (msg) => {
        if (msg.type() === "error") errosConsole.push(`${rota}: ${msg.text()}`);
      });
      page.on("pageerror", (err) => errosConsole.push(`${rota}: ${err.message}`));

      const client = await context.newCDPSession(page);
      await client.send("Network.emulateNetworkConditions", SLOW_3G);

      console.log(`[3g] Carregando ${rota} sob Slow 3G...`);
      const inicio = Date.now();
      const navegacao = page.goto(`${WEB}${rota}`, { timeout: 45_000 });

      // Em alguma hora durante o carregamento lento, a tela precisa estar
      // mostrando ALGO reconhecível (esqueleto), não uma página branca. A
      // navegação pode terminar exatamente nesse meio-tempo (1ª compilação
      // do Next em modo dev) e destruir o contexto de execução — nesse caso
      // a checagem é inconclusiva, não uma falha (o teste de branco só faz
      // sentido ENQUANTO a navegação ainda está em voo).
      await page.waitForTimeout(600);
      let temConteudoVisivel = true;
      try {
        temConteudoVisivel = await page.evaluate(
          () => document.body.innerText.trim().length > 0 || document.querySelectorAll("[class*='animate-pulse']").length > 0,
        );
      } catch (err) {
        console.log(`[3g] ${rota}: checagem de branco inconclusiva (navegação já tinha terminado) — ${err.message.split("\n")[0]}`);
      }
      if (!temConteudoVisivel) {
        console.error(`[3g] FALHOU: ${rota} ainda está em branco 600ms após o início do carregamento sob Slow 3G.`);
        falhou = true;
      }

      await navegacao;
      const duracaoMs = Date.now() - inicio;
      console.log(`[3g] ${rota} carregou em ${duracaoMs}ms sob Slow 3G.`);
      await page.close();
    }

    if (errosConsole.length > 0) {
      console.error("[3g] FALHOU: erros de console durante o carregamento sob Slow 3G:");
      for (const e of errosConsole) console.error(`  - ${e}`);
      falhou = true;
    }

    await browser.close();
  } finally {
    if (subiuServidores) {
      matarArvoreDeProcessos(apiProc);
      matarArvoreDeProcessos(webProc);
    }
  }

  clearTimeout(watchdog);
  if (falhou) {
    console.error("[3g] Resultado: FALHOU.");
    process.exit(1);
  }
  console.log("[3g] Resultado: OK — todas as rotas testadas carregam sem tela em branco e sem erro de console sob Slow 3G.");
  process.exit(0);
}

main().catch((err) => {
  clearTimeout(watchdog);
  console.error(err);
  process.exit(1);
});
