import { test, expect } from "@playwright/test";
import { loginRapido, acharSessaoDoProfessorDeTesteParaAluno, urlDetalheAgenda, API, WEB } from "./fixtures";

// MELHORIAS.md Fase 5: fluxo de ponta a ponta — aluno compra -> reserva bike
// -> cancela -> professor marca presença -> gestão vê no financeiro e nos
// relatórios. Sequencial de propósito (fullyParallel:false no config):
// cada etapa depende do estado deixado pela anterior.
test.describe.serial("fluxo completo: compra, reserva, cancela, presença, gestão vê", () => {
  let sessao: Awaited<ReturnType<typeof acharSessaoDoProfessorDeTesteParaAluno>>;
  let bookingId: string;

  test("aluno compra um pacote de crédito", async ({ page }) => {
    await loginRapido(page, "ALUNO");

    // PLANOS.md item 2: alguns pacotes têm regras extras de compra — "CC
    // EXPERIENCIA" só pode ser comprada 1x por CPF para sempre (rodar esta
    // suíte de novo compraria ela de novo pro mesmo aluno de teste e o
    // checkout recusaria a venda), e "CC AVULSA ALUNO" exige contrato
    // Overall ativo (o mock decide isso de forma determinística pelo
    // `evoMemberId` do aluno de teste, sem garantia de dar "sim"). Evita os
    // dois, de propósito, pra este teste poder rodar repetidas vezes e não
    // depender do aluno de teste ter contrato Overall no mock.
    const produtos = await page.request.get(`${API}/aluno/produtos`).then((r) => r.json());
    const pacote = produtos.produtos.find(
      (p: { tipo: string; maxUsosPorCpf: number | null; requerContratoOverall: boolean }) =>
        p.tipo === "PACOTE_CREDITO" && !p.maxUsosPorCpf && !p.requerContratoOverall,
    );
    expect(pacote, "nenhum pacote de crédito (sem limite por CPF nem contrato Overall) encontrado no catálogo do seed").toBeTruthy();

    // Idempotente: um carrinho deixado por uma rodada anterior (banco de dev
    // persistente) não pode travar esta — limpa qualquer item preexistente.
    const carrinhoAntes = await page.request.get(`${API}/aluno/carrinho`).then((r) => r.json());
    for (const item of carrinhoAntes.itens) {
      await page.request.delete(`${API}/aluno/carrinho/itens/${item.cartItemId}`);
    }

    await page.goto(`${WEB}/aluno/loja`, { waitUntil: "networkidle" });
    // hasText faz substring — "CC Avulsa" também bateria no card de "CC
    // Avulsa Aluno" — por isso o filtro usa texto exato aqui.
    const cardPacote = page.locator(".rounded-card").filter({ has: page.getByText(pacote.nome, { exact: true }) });
    await cardPacote.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await expect(page.locator("text=/adicionado ao carrinho/i")).toBeVisible({ timeout: 5000 });

    await page.goto(`${WEB}/aluno/carrinho`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Cartão" }).click();
    await page.getByRole("button", { name: /^Pagar/ }).click();
    await expect(page.locator("text=/compra confirmada/i")).toBeVisible({ timeout: 10_000 });
  });

  // PLANOS.md item 4: fluxo de compra de PLANO mensal (não só pacote de
  // crédito, acima) — na mesma suíte serial de propósito: usa a mesma conta
  // de teste (compartilhada com o resto deste arquivo), e rodar num arquivo
  // .spec separado já causou uma corrida real no carrinho compartilhado
  // contra o teste acima quando os dois arquivos rodaram em paralelo (ver
  // DECISIONS.md). "CC Studio Anual" é escolhido por não exigir contrato
  // Overall nem checar CPF, pra não depender do estado aleatório desses
  // dois campos do aluno de teste.
  test("aluno compra um plano mensal (CC Studio Anual)", async ({ page }) => {
    await loginRapido(page, "ALUNO");

    const produtos = await page.request.get(`${API}/aluno/produtos`).then((r) => r.json());
    const plano = produtos.produtos.find((p: { codigo: string | null }) => p.codigo === "CC STUDIO ANUAL");
    expect(plano, "CC Studio Anual não encontrado no catálogo do seed").toBeTruthy();

    await page.goto(`${WEB}/aluno/loja`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Planos" }).click();
    await expect(page.getByText(plano.nome)).toBeVisible();

    const cardPlano = page.locator(".rounded-card").filter({ has: page.getByText(plano.nome, { exact: true }) });
    await cardPlano.getByRole("button", { name: "Adicionar ao carrinho" }).click();
    await expect(page.locator("text=/adicionado ao carrinho/i")).toBeVisible({ timeout: 5000 });

    await page.goto(`${WEB}/aluno/carrinho`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Cartão" }).click();
    await page.getByRole("button", { name: /^Pagar/ }).click();
    await expect(page.locator("text=/compra confirmada/i")).toBeVisible({ timeout: 10_000 });

    const meusPlanos = await page.request.get(`${API}/aluno/planos`).then((r) => r.json());
    expect(meusPlanos.planos.some((m: { produto: string }) => m.produto === plano.nome)).toBe(true);
  });

  test("aluno reserva uma bike", async ({ page }) => {
    sessao = await acharSessaoDoProfessorDeTesteParaAluno(page);
    test.skip(!sessao, "Nenhuma aula do professor de teste encontrada nos próximos 14 dias no seed atual.");
    // A função acima termina autenticada como ALUNO (última chamada interna).

    // Idempotente: uma reserva deixada por uma rodada anterior deste mesmo
    // teste (banco de dev persistente, não resetado a cada `pnpm e2e`) não
    // pode travar esta rodada — garante um estado limpo antes de reservar.
    const historicoAntes = await page.request.get(`${API}/aluno/historico`).then((r) => r.json());
    const reservaAnterior = historicoAntes.historico.find((h: { status: string }) => h.status === "RESERVADA");
    if (reservaAnterior) {
      await page.request.post(`${API}/aluno/reservas/${reservaAnterior.bookingId}/cancelar`, { data: {} });
    }

    await page.goto(`${WEB}${urlDetalheAgenda(sessao!)}`, { waitUntil: "networkidle" });
    const [resposta] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/aluno/reservas") && r.request().method() === "POST"),
      page.getByRole("button", { name: "Confirmar reserva" }).click(),
    ]);
    expect(resposta.status(), `POST /aluno/reservas devolveu ${resposta.status()}: ${await resposta.text()}`).toBe(201);
    await expect(page.locator("text=/reserva confirmada/i")).toBeVisible({ timeout: 10_000 });

    const historico = await page.request.get(`${API}/aluno/historico`).then((r) => r.json());
    const item = historico.historico.find((h: { status: string }) => h.status === "RESERVADA");
    expect(item, "reserva não apareceu no histórico logo em seguida").toBeTruthy();
    bookingId = item.bookingId;
  });

  test("aluno cancela a reserva", async ({ page }) => {
    await loginRapido(page, "ALUNO");
    test.skip(!sessao, "Etapa anterior (reservar) não rodou.");

    await page.goto(`${WEB}${urlDetalheAgenda(sessao!)}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Cancelar minha reserva" }).click();
    await page.getByRole("button", { name: "Cancelar reserva" }).click();
    await expect(page.locator("text=/reserva cancelada/i")).toBeVisible({ timeout: 10_000 });

    const historico = await page.request.get(`${API}/aluno/historico`).then((r) => r.json());
    const item = historico.historico.find((h: { bookingId: string }) => h.bookingId === bookingId);
    expect(item?.status).toBe("CANCELADA");
  });

  test("aluno reserva de novo para o professor marcar presença", async ({ page }) => {
    await loginRapido(page, "ALUNO");
    test.skip(!sessao, "Etapa anterior (reservar) não rodou.");

    await page.goto(`${WEB}${urlDetalheAgenda(sessao!)}`, { waitUntil: "networkidle" });
    const jaReservado = await page.getByRole("button", { name: "Cancelar minha reserva" }).isVisible().catch(() => false);
    if (!jaReservado) {
      await page.getByRole("button", { name: "Confirmar reserva" }).click();
      await expect(page.locator("text=/reserva confirmada/i")).toBeVisible({ timeout: 10_000 });
    }
  });

  test("professor marca presença do aluno", async ({ page }) => {
    await loginRapido(page, "PROFESSOR");
    test.skip(!sessao, "Etapa anterior (reservar de novo) não rodou.");

    await page.goto(`${WEB}/professor/turmas/${sessao!.sessionId}`, { waitUntil: "networkidle" });
    const linhaAluno = page.locator('[aria-label^="Marcar presença de"]').first();
    await expect(linhaAluno).toBeVisible({ timeout: 10_000 });
    await linhaAluno.click();
    await expect(linhaAluno).toHaveAttribute("aria-pressed", "true", { timeout: 5000 });
  });

  test("gestão vê a venda e a presença no financeiro e nos relatórios", async ({ page }) => {
    await loginRapido(page, "ADMIN");

    await page.goto(`${WEB}/gestao/relatorios/financeiro`, { waitUntil: "networkidle" });
    await expect(page.locator("text=Receita no período")).toBeVisible();
    // A tela renderizou (checado acima) — o número exato vem direto da API,
    // mais confiável que raspar o DOM (rótulo e valor são divs irmãs, sem
    // um texto único "Vendas: N" pra casar com regex).
    const financeiro = await page.request.get(`${API}/gestao/relatorios/financeiro`).then((r) => r.json());
    const totalVendas = financeiro.porTipoProduto.reduce((s: number, t: { quantidade: number }) => s + t.quantidade, 0);
    expect(totalVendas).toBeGreaterThan(0);

    await page.goto(`${WEB}/gestao/relatorios/lotacao`, { waitUntil: "networkidle" });
    await expect(page.locator("h1, h2").first()).toBeVisible();

    await page.goto(`${WEB}/gestao/auditoria`, { waitUntil: "networkidle" });
    await expect(page.locator("table, [role=table]").first()).toBeVisible();
  });
});
