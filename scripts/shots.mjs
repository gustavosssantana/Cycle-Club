#!/usr/bin/env node
// MELHORIAS.md Fase 0: tira print de todas as rotas, de cada perfil, nos 4
// tamanhos pedidos, para comparar antes/depois da rodada de melhoria.
//
// Uso: node scripts/shots.mjs [antes|depois]  (padrão: antes)

import { chromium } from "@playwright/test";
import { spawn, execSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const modo = process.argv[2] ?? "antes";
const outDir = path.join(repoRoot, "design", "review", modo);
mkdirSync(outDir, { recursive: true });

const API = "http://localhost:3333";
const WEB = "http://localhost:3000";

// CLAUDE.md "regras de execução contínua": todo script que abre navegador/
// servidor precisa de timeout global, pra nunca ficar pendurado sem dar
// sinal de vida (já aconteceu 2x: script travado em silêncio por horas).
const TIMEOUT_GERAL_MS = 10 * 60_000;
const watchdog = setTimeout(() => {
  console.error(`[shots] FALHOU: watchdog — mais de ${TIMEOUT_GERAL_MS / 60_000} min sem terminar. Abortando.`);
  process.exit(1);
}, TIMEOUT_GERAL_MS);
watchdog.unref?.();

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

const TODOS_VIEWPORTS = [
  // REDESIGN.md: 360px adicionado (o Android mais estreito comum) — o mapa
  // de bikes precisa caber inteiro nos dois tamanhos de celular, não só em 390.
  { w: 360, h: 800, label: "360x800" },
  { w: 390, h: 844, label: "390x844" },
  { w: 820, h: 1180, label: "820x1180" },
  { w: 1180, h: 820, label: "1180x820" },
  { w: 1440, h: 900, label: "1440x900" },
];

// demo-segunda (TAREFA 1): permite restringir viewports/temas/grupos via env,
// sem mudar o comportamento padrão de `pnpm shots [antes|depois]` (continua
// capturando os 5 tamanhos, tema noite, todos os grupos).
const VIEWPORTS = process.env.CYCLE_SHOTS_VIEWPORTS
  ? TODOS_VIEWPORTS.filter((vp) => process.env.CYCLE_SHOTS_VIEWPORTS.split(",").includes(vp.label))
  : TODOS_VIEWPORTS;
const TEMAS = process.env.CYCLE_SHOTS_TEMAS ? process.env.CYCLE_SHOTS_TEMAS.split(",") : ["noite"];
const GRUPOS_FILTRO = process.env.CYCLE_SHOTS_GRUPOS ? process.env.CYCLE_SHOTS_GRUPOS.split(",") : null;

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
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) throw new Error(`login-rapido(${papel}) falhou: ${resp.status}`);
  const setCookie = resp.headers.get("set-cookie");
  const match = setCookie?.match(/cycle_session=([^;]+)/);
  if (!match) throw new Error(`login-rapido(${papel}) não devolveu cookie de sessão`);
  return decodeURIComponent(match[1]);
}

async function pegarJson(cookie, url) {
  try {
    const resp = await fetch(url, { headers: { cookie: `cycle_session=${cookie}` }, signal: AbortSignal.timeout(5000) });
    if (!resp.ok) return null;
    return await resp.json();
  } catch {
    return null;
  }
}

function hoje(offsetDias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  return d.toISOString().slice(0, 10);
}

// PLANOS.md item 0: a captura "aluno-agenda-sessao" precisa abrir uma aula
// de BIKE de verdade, senão o mapa da sala não aparece na tela. Guarda a
// primeira aula de qualquer modalidade como reserva, mas prioriza achar uma
// de bike nos próximos 14 dias.
async function acharSessionIdAluno(cookie) {
  let qualquerUma = null;
  for (let i = 0; i < 14; i++) {
    const dados = await pegarJson(cookie, `${API}/aluno/agenda?data=${hoje(i)}`);
    if (!dados?.itens?.length) continue;
    if (!qualquerUma) qualquerUma = dados.itens[0].sessionId;
    const bike = dados.itens.find((item) => item.modalidade === "BIKE");
    if (bike) return bike.sessionId;
  }
  return qualquerUma;
}

async function acharSessionIdProfessor(cookie) {
  for (let i = 0; i < 14; i++) {
    const dados = await pegarJson(cookie, `${API}/professor/turmas?data=${hoje(i)}`);
    if (dados?.turmas?.length) return dados.turmas[0].sessionId;
  }
  return null;
}

async function acharCodigoIndicacao(cookie) {
  const dados = await pegarJson(cookie, `${API}/aluno/indicacao`);
  return dados?.codigo ?? null;
}

async function construirRotas() {
  const cookieAluno = await loginRapido("ALUNO");
  const cookieProfessor = await loginRapido("PROFESSOR");
  const cookieAdmin = await loginRapido("ADMIN");
  const cookieFinanceiro = await loginRapido("FINANCEIRO");

  const sessionIdAluno = (await acharSessionIdAluno(cookieAluno)) ?? "sem-aula";
  const sessionIdProfessor = (await acharSessionIdProfessor(cookieProfessor)) ?? "sem-aula";
  const codigoIndicacao = (await acharCodigoIndicacao(cookieAluno)) ?? "SEMCODIGO";

  return {
    publico: {
      cookie: null,
      rotas: [
        ["/", "home"],
        ["/experimental", "experimental"],
        ["/aluno/login", "aluno-login"],
        ["/aluno/cadastro", "aluno-cadastro"],
        ["/aluno/esqueci-senha", "aluno-esqueci-senha"],
        ["/professor/login", "professor-login"],
        ["/gestao/login", "gestao-login"],
        [`/indicacao/${codigoIndicacao}`, "indicacao-codigo"],
      ],
    },
    aluno: {
      cookie: cookieAluno,
      rotas: [
        ["/aluno", "painel"],
        [`/aluno/agenda/${sessionIdAluno}`, "agenda-sessao"],
        ["/aluno/avaliacao-fisica", "avaliacao-fisica"],
        ["/aluno/carrinho", "carrinho"],
        ["/aluno/conquistas", "conquistas"],
        ["/aluno/estatisticas", "estatisticas"],
        ["/aluno/historico", "historico"],
        ["/aluno/indicacao", "indicacao"],
        ["/aluno/loja", "loja"],
        ["/aluno/planos", "planos"],
        ["/aluno/pontos", "pontos"],
        ["/aluno/ranking", "ranking"],
        ["/aluno/seguranca", "seguranca"],
        ["/aluno/treinos", "treinos"],
      ],
    },
    professor: {
      cookie: cookieProfessor,
      rotas: [
        ["/professor", "painel"],
        ["/professor/ajustes", "ajustes"],
        ["/professor/desempenho", "desempenho"],
        ["/professor/substituicoes", "substituicoes"],
        [`/professor/turmas/${sessionIdProfessor}`, "turma-detalhe"],
      ],
    },
    "gestao-admin": {
      cookie: cookieAdmin,
      rotas: [
        ["/gestao", "painel"],
        ["/gestao/aprovacoes", "aprovacoes"],
        ["/gestao/auditoria", "auditoria"],
        ["/gestao/bikes", "bikes"],
        ["/gestao/configuracoes", "configuracoes"],
        ["/gestao/cupons", "cupons"],
        ["/gestao/dev", "dev"],
        ["/gestao/email", "email"],
        ["/gestao/equipe", "equipe"],
        ["/gestao/eventos", "eventos"],
        ["/gestao/pacotes", "pacotes"],
        ["/gestao/pre-venda", "pre-venda"],
        ["/gestao/relatorios/financeiro", "relatorios-financeiro"],
        ["/gestao/relatorios/funil", "relatorios-funil"],
        ["/gestao/relatorios/lotacao", "relatorios-lotacao"],
        ["/gestao/relatorios/modalidades", "relatorios-modalidades"],
        ["/gestao/relatorios/nao-renovados", "relatorios-nao-renovados"],
        ["/gestao/relatorios/pagamentos", "relatorios-pagamentos"],
        ["/gestao/relatorios/previsao", "relatorios-previsao"],
        ["/gestao/relatorios/professores", "relatorios-professores"],
        ["/gestao/relatorios/sala", "relatorios-sala"],
        ["/gestao/relatorios/sumidos", "relatorios-sumidos"],
      ],
    },
    // Financeiro é um subconjunto do admin — só 2 telas, pra confirmar
    // visualmente que o acesso restrito (admin-only) funciona certo.
    "gestao-financeiro": {
      cookie: cookieFinanceiro,
      rotas: [
        ["/gestao", "painel"],
        ["/gestao/equipe", "equipe-restrito"],
      ],
      viewportsLimitados: true,
    },
  };
}

async function main() {
  console.log(`[shots] Modo: ${modo} -> ${outDir}`);

  let subiuServidores = false;
  const jaNoAr = (await estaNoAr(`${API}/health`)) && (await estaNoAr(WEB));
  let apiProc;
  let webProc;

  try {
    if (!jaNoAr) {
      console.log("[shots] Subindo servidores de dev (DEV_SKIP_2FA=true, só pra esta captura)...");
      const env = { ...process.env, NODE_ENV: "development", DEV_SKIP_2FA: "true" };
      apiProc = spawn("pnpm", ["--filter", "@cycle-club/api", "run", "dev"], { cwd: repoRoot, env, stdio: "inherit", shell: true });
      webProc = spawn("pnpm", ["--filter", "@cycle-club/web", "run", "dev"], { cwd: repoRoot, env, stdio: "inherit", shell: true });
      subiuServidores = true;
      const ok = (await esperarNoAr(`${API}/health`)) && (await esperarNoAr(WEB));
      if (!ok) throw new Error("Servidores de dev não ficaram prontos a tempo.");
    } else {
      console.log("[shots] Servidores de dev já estavam no ar — reaproveitando.");
      const disponivel = await fetch(`${API}/auth/dev/disponivel`).then((r) => r.json());
      if (!disponivel.disponivel) {
        throw new Error(
          "Os servidores já no ar não têm DEV_SKIP_2FA ligado — pare o `pnpm dev` atual e rode `pnpm shots` de novo (ele sobe os servidores certos sozinho).",
        );
      }
    }

    let grupos = await construirRotas();
    if (GRUPOS_FILTRO) {
      grupos = Object.fromEntries(Object.entries(grupos).filter(([papel]) => GRUPOS_FILTRO.includes(papel)));
    }
    const browser = await chromium.launch();

    let total = 0;
    let falhas = 0;

    for (const tema of TEMAS) {
      for (const [papel, { cookie, rotas, viewportsLimitados }] of Object.entries(grupos)) {
        const context = await browser.newContext();
        if (cookie) {
          await context.addCookies([{ name: "cycle_session", value: cookie, domain: "localhost", path: "/" }]);
        }
        // Cookie-espelho do tema (lib/theme-context.tsx) — faz o HTML já nascer
        // com `data-theme="dia"` no servidor, sem precisar clicar no botão.
        if (tema === "dia") {
          await context.addCookies([{ name: "cycle-tema", value: "dia", domain: "localhost", path: "/" }]);
        }
        const page = await context.newPage();
        const viewports = viewportsLimitados ? [VIEWPORTS[0]].filter(Boolean) : VIEWPORTS;

        for (const [rota, slug] of rotas) {
          for (const vp of viewports) {
            total++;
            const arquivo = path.join(outDir, `${papel}-${slug}-${vp.label}-${tema}.png`);
            try {
              await page.setViewportSize({ width: vp.w, height: vp.h });
              await page.goto(`${WEB}${rota}`, { waitUntil: "networkidle", timeout: 15000 });
              await page.waitForTimeout(300);
              await page.screenshot({ path: arquivo, fullPage: true });
            } catch (err) {
              falhas++;
              console.error(`[shots] Falhou ${papel} ${rota} ${vp.label} ${tema}: ${err.message}`);
            }
          }
        }
        await context.close();
      }
    }

    await browser.close();
    console.log(`[shots] Concluído: ${total} capturas tentadas, ${falhas} falharam. Salvo em ${outDir}`);
  } finally {
    if (subiuServidores) {
      matarArvoreDeProcessos(apiProc);
      matarArvoreDeProcessos(webProc);
    }
  }
  clearTimeout(watchdog);
  process.exit(0);
}

main().catch((err) => {
  clearTimeout(watchdog);
  console.error("[shots] Erro fatal:", err);
  process.exit(1);
});
