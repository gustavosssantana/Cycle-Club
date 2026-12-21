import { describe, expect, it } from "vitest";
import { spDateTime } from "../../lib/datetime.js";
import { faseAtual, precoVigenteCents, produtoDisponivelNaFase } from "./pricing-phase.service.js";

const config = {
  inauguracaoEm: spDateTime(2027, 3, 6, 0, 0),
  precoRegularDesdeEm: spDateTime(2027, 4, 1, 0, 0),
};

describe("faseAtual (PLANOS.md item 1: troca de fase de preço pela data)", () => {
  it("antes da inauguração é pré-venda", () => {
    expect(faseAtual(config, spDateTime(2027, 3, 5, 23, 0))).toBe("PRE_VENDA");
  });

  it("no dia da inauguração já é inauguração", () => {
    expect(faseAtual(config, spDateTime(2027, 3, 6, 0, 1))).toBe("INAUGURACAO");
  });

  it("entre inauguração e preço regular é inauguração", () => {
    expect(faseAtual(config, spDateTime(2027, 3, 20, 12, 0))).toBe("INAUGURACAO");
  });

  it("a partir do preço regular é regular", () => {
    expect(faseAtual(config, spDateTime(2027, 4, 1, 0, 0))).toBe("REGULAR");
    expect(faseAtual(config, spDateTime(2027, 6, 1, 0, 0))).toBe("REGULAR");
  });
});

describe("precoVigenteCents", () => {
  it("usa o preço da fase quando existe", () => {
    const produto = { priceCents: 11900, priceCentsPreVenda: 8900, priceCentsInauguracao: 9900 };
    expect(precoVigenteCents(produto, "PRE_VENDA")).toBe(8900);
    expect(precoVigenteCents(produto, "INAUGURACAO")).toBe(9900);
    expect(precoVigenteCents(produto, "REGULAR")).toBe(11900);
  });

  it("cai pro preço regular quando a fase não tem preço próprio (produto sem fases, comportamento antigo)", () => {
    const produto = { priceCents: 5000, priceCentsPreVenda: null, priceCentsInauguracao: null };
    expect(precoVigenteCents(produto, "PRE_VENDA")).toBe(5000);
    expect(precoVigenteCents(produto, "INAUGURACAO")).toBe(5000);
    expect(precoVigenteCents(produto, "REGULAR")).toBe(5000);
  });
});

describe("produtoDisponivelNaFase (CC STUDIO MENSAL: não vende na pré-venda)", () => {
  it("indisponível na pré-venda quando disponivelPreVenda é falso", () => {
    expect(produtoDisponivelNaFase({ disponivelPreVenda: false }, "PRE_VENDA")).toBe(false);
  });

  it("disponível nas outras fases mesmo com disponivelPreVenda falso", () => {
    expect(produtoDisponivelNaFase({ disponivelPreVenda: false }, "INAUGURACAO")).toBe(true);
    expect(produtoDisponivelNaFase({ disponivelPreVenda: false }, "REGULAR")).toBe(true);
  });

  it("disponível em qualquer fase por padrão", () => {
    expect(produtoDisponivelNaFase({ disponivelPreVenda: true }, "PRE_VENDA")).toBe(true);
  });
});
