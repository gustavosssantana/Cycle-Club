import { test, expect } from "@playwright/test";
import { WEB, loginRapido } from "./fixtures";

// REDESIGN-4.md item 6: "pnpm e2e (incluir troca de tema e os diferenciais)".

test.describe("modo Dia/Noite", () => {
  test("alterna o tema, persiste no localStorage e sobrevive a um reload sem flash", async ({ page }) => {
    await page.goto(`${WEB}/`);
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dia");

    await page.getByRole("button", { name: /mudar para modo dia/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dia");
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem("cycle-tema"))).toBe("dia");

    await page.reload();
    // O cookie (lido no Server Component) já nasce com o atributo certo —
    // sem isso o teste pegaria o flash de 1 frame que o item 2 proíbe.
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dia");

    await page.getByRole("button", { name: /mudar para modo noite/i }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dia");
  });
});

test.describe("diferenciais (REDESIGN-4.md item 5)", () => {
  test("Meu mês no Cycle carrega a retrospectiva com o primeiro slide", async ({ page }) => {
    await loginRapido(page, "ALUNO");
    await page.goto(`${WEB}/aluno/meu-mes`);
    await expect(page.getByText("Meu mês no")).toBeVisible();
    await expect(page.getByText(/EM .* DE 2026, VOCÊ PEDALOU|em .* de 2026, você pedalou/i)).toBeVisible();
  });

  test("carteirinha digital mostra o QR e o código em texto", async ({ page }) => {
    await loginRapido(page, "ALUNO");
    await page.goto(`${WEB}/aluno/carteirinha`);
    await expect(page.getByRole("img", { name: /qr code de check-in/i })).toBeVisible();
    await expect(page.getByText(/^[a-z0-9]+\.[a-f0-9]{16}$/i)).toBeVisible();
  });

  test("check-in por QR: o modal abre com câmera e código manual sempre disponíveis", async ({ page, request }) => {
    await loginRapido(page, "PROFESSOR");
    const turmasResp = await request.get(`${WEB.replace("3000", "3333")}/professor/turmas?data=${new Date().toISOString().slice(0, 10)}`);
    const turmas = await turmasResp.json();
    const sessionId = turmas.turmas?.[0]?.sessionId;
    test.skip(!sessionId, "nenhuma turma do professor de teste hoje");

    await page.goto(`${WEB}/professor/turmas/${sessionId}`);
    await page.getByRole("button", { name: /check-in por qr/i }).click();
    await expect(page.getByRole("button", { name: /abrir câmera e escanear/i })).toBeVisible();
    await expect(page.getByPlaceholder(/peça pro aluno ditar/i)).toBeVisible();

    // Código inválido tem que ser recusado, sem marcar presença de ninguém.
    await page.getByPlaceholder(/peça pro aluno ditar/i).fill("codigo-invalido-123");
    await page.getByRole("button", { name: /confirmar check-in/i }).click();
    await expect(page.getByText(/código inválido/i)).toBeVisible();
  });

  test("Modo Telão é protegido e mostra o mapa da sala em tela cheia", async ({ page }) => {
    await loginRapido(page, "ADMIN");
    await page.goto(`${WEB}/gestao/telao`);
    await expect(page.getByRole("link", { name: /sair do modo telão/i })).toBeVisible();
    // Tela cheia de verdade: sem a barra lateral da gestão.
    await expect(page.getByRole("link", { name: "Financeiro" })).toHaveCount(0);
  });

  test("sequência semanal aparece no painel do aluno quando há sequência", async ({ page }) => {
    await loginRapido(page, "ALUNO");
    await page.goto(`${WEB}/aluno`);
    await expect(page.getByText(/semana.*seguida.*pedalando/i)).toBeVisible();
  });
});
