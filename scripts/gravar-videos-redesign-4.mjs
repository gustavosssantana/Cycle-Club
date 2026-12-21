#!/usr/bin/env node
// REDESIGN-4.md item 6: 4 vídeos curtos (troca Dia/Noite, roda da bike
// girando, "Meu mês no Cycle", Modo Telão). Espera API (:3333) e site
// (:3000) já rodando (`pnpm demo` ou `pnpm dev`). Script solto, de uso único
// — não faz parte do app nem roda em CI.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, "../design/review/animacoes");
fs.mkdirSync(OUT_DIR, { recursive: true });

const API = "http://localhost:3333";
const WEB = "http://localhost:3000";
const SIZE = { width: 800, height: 700 };

async function loginRapido(request, papel) {
  const resp = await request.post(`${API}/auth/dev/login-rapido`, { data: { papel } });
  if (!resp.ok()) throw new Error(`login-rapido(${papel}) falhou: ${resp.status()}`);
}

async function gravar(nome, fn) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: OUT_DIR, size: SIZE } });
  const page = await context.newPage();
  try {
    await fn(page, context);
  } finally {
    await page.close();
    await context.close();
    await browser.close();
  }
  // Playwright nomeia o .webm com um hash aleatório — acha o mais recente e renomeia.
  const arquivos = fs
    .readdirSync(OUT_DIR)
    .filter((f) => f.endsWith(".webm"))
    .map((f) => ({ f, t: fs.statSync(path.join(OUT_DIR, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  const maisRecente = arquivos[0]?.f;
  if (maisRecente) {
    fs.renameSync(path.join(OUT_DIR, maisRecente), path.join(OUT_DIR, `${nome}.webm`));
    console.log(`[video] ${nome}.webm pronto`);
  } else {
    console.error(`[video] FALHOU: nenhum .webm gerado para ${nome}`);
  }
}

await gravar("06-troca-tema", async (page) => {
  await page.goto(`${WEB}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: /mudar para modo dia/i }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: /mudar para modo noite/i }).click();
  await page.waitForTimeout(800);
});

await gravar("07-roda-da-bike-girando", async (page, context) => {
  await loginRapido(context.request, "ALUNO");
  const d = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const agenda = await context.request.get(`${API}/aluno/agenda?data=${d}&modalidade=BIKE`).then((r) => r.json());
  const aberta = agenda.itens?.find((i) => i.status === "ABERTA" && i.ocupadas < i.capacidade) ?? agenda.itens?.[0];
  const sessionId = aberta?.sessionId;
  if (!sessionId) throw new Error("sem sessão de bike amanhã pra gravar");
  await page.goto(`${WEB}/aluno/agenda/${sessionId}`, { waitUntil: "networkidle" });
  await page.waitForSelector('[role="group"][aria-label*="Mapa da sala"]');
  await page.waitForTimeout(500);
  const bikeLivre = page.locator('button[aria-label*="livre"]').first();
  await bikeLivre.waitFor({ state: "visible", timeout: 10_000 });
  await bikeLivre.click();
  await page.waitForTimeout(1800);
});

await gravar("08-meu-mes-no-cycle", async (page, context) => {
  await loginRapido(context.request, "ALUNO");
  await page.goto(`${WEB}/aluno/meu-mes`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 3; i++) {
    await page.mouse.click(SIZE.width - 60, 400);
    await page.waitForTimeout(1200);
  }
});

await gravar("09-modo-telao", async (page, context) => {
  await loginRapido(context.request, "ADMIN");
  await page.goto(`${WEB}/gestao/telao`, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
});

console.log("\nTodos os vídeos gravados em design/review/animacoes/");
