#!/usr/bin/env node
// MELHORIAS.md Fase 0/2: mede p50/p95 dos endpoints GET mais usados da API,
// pra ter um número de "antes" e "depois" (em dev local, com o seed).
//
// Uso: node scripts/perf.mjs (espera a API já estar rodando em :3333)

const API = "http://localhost:3333";
const REPETICOES = 30;

async function loginRapido(papel) {
  const resp = await fetch(`${API}/auth/dev/login-rapido`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ papel }),
  });
  if (!resp.ok) throw new Error(`login-rapido(${papel}) falhou: ${resp.status}`);
  const setCookie = resp.headers.get("set-cookie");
  const match = setCookie?.match(/cycle_session=([^;]+)/);
  return decodeURIComponent(match[1]);
}

function hoje(offsetDias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  return d.toISOString().slice(0, 10);
}

function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b);
  const idx = Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1);
  return ordenados[idx];
}

async function medir(nome, url, cookie) {
  const tempos = [];
  for (let i = 0; i < REPETICOES; i++) {
    const inicio = performance.now();
    const resp = await fetch(url, cookie ? { headers: { cookie: `cycle_session=${cookie}` } } : {});
    await resp.arrayBuffer();
    tempos.push(performance.now() - inicio);
  }
  return { nome, p50: percentil(tempos, 50), p95: percentil(tempos, 95) };
}

async function main() {
  const disponivel = await fetch(`${API}/auth/dev/disponivel`).then((r) => r.json());
  if (!disponivel.disponivel) {
    throw new Error("Precisa de NODE_ENV=development e DEV_SKIP_2FA=true na API rodando (ex.: suba com `pnpm demo` ou `pnpm shots`).");
  }

  const cookieAluno = await loginRapido("ALUNO");
  const cookieProfessor = await loginRapido("PROFESSOR");
  const cookieAdmin = await loginRapido("ADMIN");

  const data = hoje(1);
  const endpoints = [
    ["GET /health", `${API}/health`, null],
    ["GET /aluno/agenda", `${API}/aluno/agenda?data=${data}`, cookieAluno],
    ["GET /aluno/historico", `${API}/aluno/historico`, cookieAluno],
    ["GET /aluno/estatisticas", `${API}/aluno/estatisticas`, cookieAluno],
    ["GET /aluno/conquistas", `${API}/aluno/conquistas`, cookieAluno],
    ["GET /aluno/planos", `${API}/aluno/planos`, cookieAluno],
    ["GET /aluno/carrinho", `${API}/aluno/carrinho`, cookieAluno],
    ["GET /aluno/ranking", `${API}/aluno/ranking`, cookieAluno],
    ["GET /aluno/pontos", `${API}/aluno/pontos`, cookieAluno],
    ["GET /aluno/indicacao", `${API}/aluno/indicacao`, cookieAluno],
    ["GET /professor/turmas", `${API}/professor/turmas?data=${data}`, cookieProfessor],
    ["GET /gestao/painel", `${API}/gestao/painel`, cookieAdmin],
    ["GET /gestao/relatorios/financeiro", `${API}/gestao/relatorios/financeiro`, cookieAdmin],
    ["GET /gestao/relatorios/lotacao", `${API}/gestao/relatorios/lotacao`, cookieAdmin],
    ["GET /gestao/relatorios/pagamentos", `${API}/gestao/relatorios/pagamentos`, cookieAdmin],
    ["GET /gestao/equipe", `${API}/gestao/equipe`, cookieAdmin],
  ];

  console.log(`[perf] ${REPETICOES} chamadas por endpoint (sequencial, dev local)\n`);
  console.log("endpoint".padEnd(38), "p50 (ms)".padEnd(10), "p95 (ms)");
  for (const [nome, url, cookie] of endpoints) {
    const r = await medir(nome, url, cookie);
    console.log(r.nome.padEnd(38), r.p50.toFixed(1).padEnd(10), r.p95.toFixed(1));
  }
}

main().catch((err) => {
  console.error("[perf] Erro:", err);
  process.exit(1);
});
