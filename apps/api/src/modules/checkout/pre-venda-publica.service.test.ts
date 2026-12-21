import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createTestProduct, createTestUnit } from "../../test/fixtures.js";
import { getPreVendaPublica } from "./pre-venda-publica.service.js";

describe("getPreVendaPublica (AJUSTES-PREVENDA.md)", () => {
  it("usa o nome de exibição, nunca o código interno, e agrupa combo/addon/estúdio corretamente", async () => {
    const unit = await createTestUnit();
    await prisma.product.create({
      data: {
        unitId: unit.id,
        type: "PLANO_MENSAL",
        name: "CC Addon 4",
        publicName: "4 aulas por mês",
        code: "CC ADDON 4",
        priceCents: 11900,
        durationDays: 365,
        requiresOverallContract: true,
      },
    });
    await prisma.product.create({
      data: {
        unitId: unit.id,
        type: "PLANO_MENSAL",
        name: "CC Combo 4",
        publicName: "Musculação + 4 aulas/mês",
        code: "CC COMBO 4",
        priceCents: 41700,
        durationDays: 365,
      },
    });
    await prisma.product.create({
      data: {
        unitId: unit.id,
        type: "PLANO_MENSAL",
        name: "CC Studio Anual",
        publicName: "Anual ilimitado",
        code: "CC STUDIO ANUAL",
        priceCents: 39900,
        durationDays: 365,
        creditRule: "UM_POR_DIA",
      },
    });

    const resultado = await getPreVendaPublica(unit.id);
    const nomes = resultado.planos.map((p) => p.nome);
    expect(nomes).not.toContain("CC Addon 4");
    expect(nomes).toContain("4 aulas por mês");

    expect(resultado.planos.find((p) => p.codigo === "CC ADDON 4")?.grupo).toBe("JA_ALUNO_OVERALL");
    expect(resultado.planos.find((p) => p.codigo === "CC COMBO 4")?.grupo).toBe("COMBO");
    expect(resultado.planos.find((p) => p.codigo === "CC STUDIO ANUAL")?.grupo).toBe("SO_STUDIO");
  });

  it("pacote, avulsa e experiência entram no grupo 'Só studio' e ganham destaque (avulsa/experiência)", async () => {
    const unit = await createTestUnit();
    await createTestProduct(unit.id, { code: "CC PACOTE 5", credits: 5, priceCents: 24500 });
    await createTestProduct(unit.id, { code: "CC AVULSA", credits: 1, priceCents: 5400 });
    await createTestProduct(unit.id, { code: "CC EXPERIENCIA", credits: 2, priceCents: 3900, maxUsosPorCpf: 1 });

    const resultado = await getPreVendaPublica(unit.id);
    const pacote = resultado.planos.find((p) => p.codigo === "CC PACOTE 5");
    const avulsa = resultado.planos.find((p) => p.codigo === "CC AVULSA");
    const experiencia = resultado.planos.find((p) => p.codigo === "CC EXPERIENCIA");

    expect(pacote?.grupo).toBe("SO_STUDIO");
    expect(pacote?.destaque).toBe(false);
    expect(avulsa?.grupo).toBe("SO_STUDIO");
    expect(avulsa?.destaque).toBe(true);
    expect(experiencia?.destaque).toBe(true);
  });

  it("add-on mostra preço com o sinal de + (cobrança adicional sobre o contrato Overall)", async () => {
    const unit = await createTestUnit();
    await prisma.product.create({
      data: { unitId: unit.id, type: "PLANO_MENSAL", name: "CC Addon 4", code: "CC ADDON 4", priceCents: 11900, durationDays: 365 },
    });
    await prisma.product.create({
      data: { unitId: unit.id, type: "PLANO_MENSAL", name: "CC Studio Anual", code: "CC STUDIO ANUAL", priceCents: 39900, durationDays: 365 },
    });

    const resultado = await getPreVendaPublica(unit.id);
    expect(resultado.planos.find((p) => p.codigo === "CC ADDON 4")?.ehAdicional).toBe(true);
    expect(resultado.planos.find((p) => p.codigo === "CC STUDIO ANUAL")?.ehAdicional).toBe(false);
  });

  it("produto sem código fica fora da pré-venda (código é obrigatório pra aparecer)", async () => {
    const unit = await createTestUnit();
    await createTestProduct(unit.id, { credits: 5 }); // sem `code`

    const resultado = await getPreVendaPublica(unit.id);
    expect(resultado.planos).toHaveLength(0);
  });
});
