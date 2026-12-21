#!/usr/bin/env node
// REDESIGN-3.md item 2 / REDESIGN-4.md item 6: checagem automática de
// contraste com axe-core, só em dev/teste — não entra no bundle do site
// (script solto, não importado por nenhuma página). REDESIGN-4.md: roda
// cada rota nos dois temas (Noite/Dia), via o mesmo cookie que
// `lib/theme-context.tsx` usa de verdade.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AXE_PATH = path.resolve(__dirname, "../apps/web/node_modules/axe-core/axe.min.js");
const AXE_SRC = fs.readFileSync(AXE_PATH, "utf8");
const WEB = "http://localhost:3000";
const API = "http://localhost:3333";

async function loginRapido(request, papel) {
  const resp = await request.post(`${API}/auth/dev/login-rapido`, { data: { papel } });
  if (!resp.ok()) throw new Error(`login-rapido(${papel}) falhou: ${resp.status()}`);
}

const ROTAS = [
  { path: "/", papel: null },
  { path: "/aluno/login", papel: null },
  { path: "/aluno/cadastro", papel: null },
  { path: "/aluno", papel: "ALUNO" },
  { path: "/aluno/agenda/__bike__", papel: "ALUNO" },
  { path: "/aluno/historico", papel: "ALUNO" },
  { path: "/aluno/planos", papel: "ALUNO" },
  { path: "/aluno/loja", papel: "ALUNO" },
  { path: "/aluno/estatisticas", papel: "ALUNO" },
  { path: "/aluno/conquistas", papel: "ALUNO" },
  { path: "/aluno/meu-mes", papel: "ALUNO" },
  { path: "/aluno/carteirinha", papel: "ALUNO" },
  { path: "/aluno/ranking", papel: "ALUNO" },
  { path: "/aluno/indicacao", papel: "ALUNO" },
  { path: "/professor", papel: "PROFESSOR" },
  { path: "/professor/turmas/__first__", papel: "PROFESSOR" },
  { path: "/gestao", papel: "ADMIN" },
  { path: "/gestao/relatorios/financeiro", papel: "ADMIN" },
  { path: "/gestao/relatorios/lotacao", papel: "ADMIN" },
  { path: "/gestao/equipe", papel: "ADMIN" },
  { path: "/gestao/telao", papel: "ADMIN" },
];

const browser = await chromium.launch();

let totalViolations = 0;

for (const tema of ["noite", "dia"]) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    ...(tema === "dia" ? { storageState: { cookies: [{ name: "cycle-tema", value: "dia", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" }], origins: [] } } : {}),
  });
  const page = await context.newPage();
  console.log(`\n=== Tema: ${tema.toUpperCase()} ===`);

  for (const rota of ROTAS) {
    if (rota.papel) await loginRapido(context.request, rota.papel);

    let url = rota.path;
    if (url === "/aluno/agenda/__bike__") {
      const d = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const agenda = await context.request.get(`${API}/aluno/agenda?data=${d}&modalidade=BIKE`).then((r) => r.json());
      url = agenda.itens?.[0] ? `/aluno/agenda/${agenda.itens[0].sessionId}` : null;
    }
    if (url === "/professor/turmas/__first__") {
      const turmas = await context.request.get(`${API}/professor/turmas?data=${new Date().toISOString().slice(0, 10)}`).then((r) => r.json());
      url = turmas.turmas?.[0] ? `/professor/turmas/${turmas.turmas[0].sessionId}` : null;
    }
    if (!url) {
      console.log(`[skip] ${rota.path} — sem dado pra montar a URL`);
      continue;
    }

    await page.goto(`${WEB}${url}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.addScriptTag({ content: AXE_SRC });
    const results = await page.evaluate(async () => {
      // eslint-disable-next-line no-undef
      return await axe.run(document, { runOnly: ["color-contrast"] });
    });

    if (results.violations.length > 0) {
      totalViolations += results.violations.length;
      console.log(`\n[FALHA] (${tema}) ${url}`);
      for (const v of results.violations) {
        for (const node of v.nodes) {
          console.log(`  - ${node.target.join(" ")}: ${node.failureSummary?.replace(/\n/g, " ")}`);
        }
      }
    } else {
      console.log(`[ok] (${tema}) ${url}`);
    }
  }

  await context.close();
}

await browser.close();
console.log(`\nTotal de violações de contraste: ${totalViolations}`);
process.exit(totalViolations > 0 ? 1 : 0);
