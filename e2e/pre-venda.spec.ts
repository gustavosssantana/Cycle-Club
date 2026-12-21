import { test, expect } from "@playwright/test";
import { WEB } from "./fixtures";

// PLANOS.md item 4: "incluir ... a página de pré-venda" na suíte de e2e —
// pública (sem login), mostra a contagem regressiva, os planos agrupados,
// o contador de fundadores e a galeria de fotos (placeholders, no seed de
// teste do `pnpm e2e`, que não sobe com fotos reais enviadas).
test("página pública mostra a seção de pré-venda com planos e contador de fundadores", async ({ page }) => {
  await page.goto(WEB, { waitUntil: "networkidle" });

  const secao = page.locator("#pre-venda");
  await expect(secao).toBeVisible();
  await expect(secao.getByText("Inauguração 6 de março de 2027")).toBeVisible();
  await expect(secao.getByText(/Faltam \d+ dias? para a inauguração/)).toBeVisible();
  await expect(secao.getByText(/vagas de fundador/)).toBeVisible();
  await expect(secao.getByText("Já sou aluno Overall")).toBeVisible();
  await expect(secao.getByText("Só studio")).toBeVisible();
  await expect(secao.getByText("Fotos do projeto")).toBeVisible();

  await expect(page.locator("footer")).toContainText("Cycle Club Overall · dentro da Overall Sports");
});
