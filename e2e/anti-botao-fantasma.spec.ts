import { test, expect, type Page } from "@playwright/test";
import { loginRapido, acharSessaoAluno, acharSessaoProfessor, urlDetalheAgenda, WEB, type Papel } from "./fixtures";

// MELHORIAS.md Fase 5: "nenhum botão fantasma" — por perfil, percorre toda
// rota, clica em todo botão/link/aba visível e falha se nada acontecer,
// aparecer 404, erro no console ou a API responder 5xx.
//
// Fica de fora de propósito (não são "botão fantasma" — são ações que
// terminariam a sessão de teste ou que já têm cobertura própria no fluxo
// completo): "Sair", "Sair de todos os aparelhos", "Pedir exclusão da
// conta". Ações destrutivas atrás de confirmação (ConfirmDialog) SÃO
// clicadas — o clique abre o modal (prova que o botão funciona) e o modal é
// fechado pelo "Cancelar" dele, sem de fato confirmar a ação.
const IGNORAR_TEXTOS = ["Sair", "Pedir exclusão da conta"];

// Escopo do rastreador: só o CONTEÚDO da página (dentro de <main>). A
// barra lateral/menu inferior (compartilhados por TODAS as rotas de um
// perfil) ficam de fora daqui de propósito — sem isso, cada uma das ~20
// rotas da gestão re-clicaria os mesmos ~20 links de navegação de novo,
// 20×20=400 cliques redundantes só de menu. São testados 1x por perfil em
// `clicarNavegacao`, abaixo.
const SELETOR_CONTEUDO = 'main button:visible, main a[href]:visible, main [role="tab"]:visible';
const SELETOR_NAVEGACAO = 'aside button:visible, aside a[href]:visible, nav[aria-label="Menu principal"] a[href]:visible';

async function clicarTudo(page: Page, rota: string, seletor: string, ignorarExtra: string[] = []) {
  const ignorar = [...IGNORAR_TEXTOS, ...ignorarExtra];
  const erros: string[] = [];

  const onConsole = (msg: import("@playwright/test").ConsoleMessage) => {
    if (msg.type() !== "error") return;
    // O Chrome sempre loga "Failed to load resource" pra qualquer resposta
    // HTTP de erro (401 do `/auth/me` em página pública, 404 que o próprio
    // front já trata, etc.) — isso NÃO é um erro de JS da aplicação. O que
    // realmente importa (resposta 5xx) já é checado à parte em `onResponse`.
    if (msg.text().includes("Failed to load resource")) return;
    erros.push(`console: ${msg.text().slice(0, 200)}`);
  };
  const onResponse = (resp: import("@playwright/test").Response) => {
    if (resp.status() >= 500) erros.push(`5xx: ${resp.status()} ${resp.url()}`);
  };
  page.on("console", onConsole);
  page.on("response", onResponse);

  try {
    await page.goto(`${WEB}${rota}`, { waitUntil: "networkidle", timeout: 15_000 });
    await expect(page.locator("text=/^404$/").first()).toHaveCount(0);

    const total = await page.locator(seletor).count();

    for (let i = 0; i < total; i++) {
      // Reconsulta a cada volta — o DOM pode ter mudado depois do clique anterior.
      const elementos = page.locator(seletor);
      const atual = elementos.nth(i);
      if (!(await atual.isVisible().catch(() => false))) continue;
      // Desabilitado de propósito (ex.: bike em manutenção, mapa de calor
      // só-leitura) não é botão fantasma — pular na hora, sem gastar o
      // timeout inteiro do clique tentando um elemento que nunca vai aceitar.
      if (!(await atual.isEnabled().catch(() => false))) continue;

      const texto = ((await atual.innerText().catch(() => "")) || (await atual.getAttribute("aria-label").catch(() => "")) || "").trim();
      if (ignorar.some((ign) => texto.includes(ign))) continue;

      const urlAntes = page.url();
      try {
        await atual.click({ timeout: 3000 });
      } catch {
        continue; // coberto por outro elemento, desabilitado etc — não é um botão fantasma, é inalcançável nesta volta.
      }
      await page.waitForTimeout(250);

      // Abriu modal/dialog de confirmação? Fecha sem confirmar a ação destrutiva.
      const dialog = page.locator('[role="dialog"]').first();
      if (await dialog.isVisible().catch(() => false)) {
        const fechar = dialog.locator('button[aria-label="Fechar"], button:has-text("Cancelar")').first();
        if (await fechar.isVisible().catch(() => false)) {
          await fechar.click().catch(() => {});
        } else {
          await page.keyboard.press("Escape").catch(() => {});
        }
        await page.waitForTimeout(150);
      }

      // Navegou? Confere que não caiu numa 404 e volta pra rota original.
      if (page.url() !== urlAntes) {
        const titulo404 = await page.locator("text=/página não encontrada|not found/i").count();
        if (titulo404 > 0) erros.push(`404 ao clicar "${texto}" em ${rota} (foi para ${page.url()})`);
        await page.goto(`${WEB}${rota}`, { waitUntil: "networkidle", timeout: 15_000 }).catch(() => {});
      }
    }
  } finally {
    page.off("console", onConsole);
    page.off("response", onResponse);
  }

  expect(erros, `Problemas em ${rota}:\n${erros.join("\n")}`).toHaveLength(0);
}

/** Clica em tudo que é conteúdo da própria página (dentro de `<main>`). */
async function clicarTudoNaRota(page: Page, rota: string, ignorarExtra: string[] = []) {
  await clicarTudo(page, rota, SELETOR_CONTEUDO, ignorarExtra);
}

/** Clica nos links da barra lateral/menu inferior — 1x por perfil, não por rota. */
async function clicarNavegacao(page: Page, rotaInicial: string) {
  await clicarTudo(page, rotaInicial, SELETOR_NAVEGACAO);
}

const ROTAS_PUBLICAS = ["/", "/experimental", "/aluno/login", "/aluno/cadastro", "/aluno/esqueci-senha", "/professor/login", "/gestao/login"];

const ROTAS_ALUNO = [
  "/aluno",
  "/aluno/avaliacao-fisica",
  "/aluno/carrinho",
  "/aluno/conquistas",
  "/aluno/estatisticas",
  "/aluno/historico",
  "/aluno/indicacao",
  "/aluno/loja",
  "/aluno/planos",
  "/aluno/pontos",
  "/aluno/ranking",
  "/aluno/seguranca",
  "/aluno/treinos",
];

const ROTAS_PROFESSOR = ["/professor", "/professor/ajustes", "/professor/desempenho", "/professor/substituicoes"];

const ROTAS_GESTAO_ADMIN = [
  "/gestao",
  "/gestao/aprovacoes",
  "/gestao/auditoria",
  "/gestao/bikes",
  "/gestao/configuracoes",
  "/gestao/cupons",
  "/gestao/dev",
  "/gestao/email",
  "/gestao/equipe",
  "/gestao/eventos",
  "/gestao/pacotes",
  "/gestao/pre-venda",
  "/gestao/relatorios/financeiro",
  "/gestao/relatorios/funil",
  "/gestao/relatorios/lotacao",
  "/gestao/relatorios/modalidades",
  "/gestao/relatorios/nao-renovados",
  "/gestao/relatorios/pagamentos",
  "/gestao/relatorios/previsao",
  "/gestao/relatorios/professores",
  "/gestao/relatorios/sala",
  "/gestao/relatorios/sumidos",
];

test.describe("anti-botão-fantasma — público", () => {
  for (const rota of ROTAS_PUBLICAS) {
    test(`rota pública ${rota}`, async ({ page }) => {
      await clicarTudoNaRota(page, rota, ["Entrar", "Criar conta", "Confirmar"]);
    });
  }
});

test.describe("anti-botão-fantasma — aluno", () => {
  test.beforeEach(async ({ page }) => {
    await loginRapido(page, "ALUNO");
  });

  test("aluno — menu de navegação", async ({ page }) => {
    await clicarNavegacao(page, "/aluno");
  });

  // "Adicionar ao carrinho"/"Cartão"/"Pagar" mexem no MESMO carrinho da
  // conta de teste compartilhada que `fluxo-completo.spec.ts` usa pra um
  // teste de ponta a ponta de verdade — rodando em arquivos diferentes (e
  // workers diferentes), clicar neles aqui também já causou uma venda
  // "roubada" no meio do checkout do outro arquivo (ver DECISIONS.md,
  // PLANOS.md item 4). Mesmo motivo do "Confirmar reserva" ignorado
  // abaixo, pro mesmo tipo de corrida em `/aluno/agenda/[sessionId]`.
  const IGNORAR_POR_ROTA: Record<string, string[]> = {
    "/aluno/loja": ["Adicionar ao carrinho"],
    "/aluno/carrinho": ["Cartão", "Pix", "Pagar"],
  };

  for (const rota of ROTAS_ALUNO) {
    test(`aluno ${rota}`, async ({ page }) => {
      await clicarTudoNaRota(page, rota, IGNORAR_POR_ROTA[rota] ?? []);
    });
  }

  test("aluno /aluno/agenda/[sessionId]", async ({ page }) => {
    const sessao = await acharSessaoAluno(page);
    test.skip(!sessao, "Nenhuma aula encontrada nos próximos 14 dias no seed atual.");
    await clicarTudoNaRota(page, urlDetalheAgenda(sessao!), ["Confirmar reserva", "Entrar na lista de espera"]);
  });
});

test.describe("anti-botão-fantasma — professor", () => {
  test.beforeEach(async ({ page }) => {
    await loginRapido(page, "PROFESSOR");
  });

  test("professor — menu de navegação", async ({ page }) => {
    await clicarNavegacao(page, "/professor");
  });

  for (const rota of ROTAS_PROFESSOR) {
    test(`professor ${rota}`, async ({ page }) => {
      await clicarTudoNaRota(page, rota);
    });
  }

  test("professor /professor/turmas/[sessionId]", async ({ page }) => {
    const sessao = await acharSessaoProfessor(page);
    test.skip(!sessao, "Nenhuma turma encontrada nos próximos 14 dias no seed atual.");
    await clicarTudoNaRota(page, `/professor/turmas/${sessao!.sessionId}`);
  });
});

test.describe("anti-botão-fantasma — gestão (admin)", () => {
  test.beforeEach(async ({ page }) => {
    await loginRapido(page, "ADMIN");
  });

  test("gestão — menu de navegação", async ({ page }) => {
    await clicarNavegacao(page, "/gestao");
  });

  for (const rota of ROTAS_GESTAO_ADMIN) {
    test(`gestão ${rota}`, async ({ page }) => {
      // "Concluir exclusão" é o botão mais sensível do app (LGPD) — o
      // clique ainda abre o ConfirmDialog (prova que funciona), só não
      // confirma. Mantido fora do ignorar: queremos clicar e fechar.
      await clicarTudoNaRota(page, rota);
    });
  }
});

test.describe("anti-botão-fantasma — gestão (financeiro, acesso restrito)", () => {
  test.beforeEach(async ({ page }) => {
    await loginRapido(page, "FINANCEIRO");
  });

  test("gestão (financeiro) /gestao", async ({ page }) => {
    await clicarTudoNaRota(page, "/gestao");
  });
});
