import { describe, expect, it } from "vitest";
import { createTestUnit } from "../test/fixtures.js";
import { renderTemplate } from "./render-template.js";

/**
 * SEGURANCA.md item A5: nome de aluno/convidado é texto de quem usa o
 * site — tem que sair escapado do e-mail renderizado, senão um nome como
 * `<img src=x onerror=...>` executa na "Caixa de e-mails (dev)" da gestão
 * (que usa `dangerouslySetInnerHTML`).
 */
describe("renderTemplate — escapa variáveis interpoladas", () => {
  it("escapa HTML vindo de uma variável, mas mantém o texto fixo do template intacto", async () => {
    const unit = await createTestUnit();
    const payload = "<img src=x onerror=alert(1)>";

    const { bodyHtml } = await renderTemplate(unit.id, "BOAS_VINDAS", { nome: payload });

    expect(bodyHtml).not.toContain("<img");
    expect(bodyHtml).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});
