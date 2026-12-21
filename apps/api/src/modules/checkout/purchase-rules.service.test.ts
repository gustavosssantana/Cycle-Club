import { describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";
import { createTestMember, createTestProduct, createTestUnit, uniqueSuffix } from "../../test/fixtures.js";
import { adicionarAoCarrinho } from "./cart.service.js";
import { finalizarCompra } from "./checkout.service.js";

describe("Add-on/Avulsa Aluno exige contrato Overall ativo (PLANOS.md item 2)", () => {
  it("recusa a compra quando o mock diz que o aluno não tem contrato Overall ativo", async () => {
    const unit = await createTestUnit();
    // MockEvoClient.temContratoOverallAtivo: `idMember % 5 !== 0` — múltiplo de 5 = sem contrato.
    const member = await createTestMember(unit.id, { evoMemberId: Math.floor(uniqueSuffix() / 5) * 5 });
    const produto = await createTestProduct(unit.id, { credits: 1, requiresOverallContract: true });

    await adicionarAoCarrinho(member.id, { produtoId: produto.id, quantidade: 1 });
    await expect(finalizarCompra(member.id, { metodoPagamento: "CARTAO" })).rejects.toThrow(/contrato ativo na Overall/);
  });

  it("aceita a compra e guarda o resultado em cache quando o aluno tem contrato ativo", async () => {
    const unit = await createTestUnit();
    const member = await createTestMember(unit.id, { evoMemberId: Math.floor(uniqueSuffix() / 5) * 5 + 1 });
    const produto = await createTestProduct(unit.id, { credits: 1, requiresOverallContract: true });

    await adicionarAoCarrinho(member.id, { produtoId: produto.id, quantidade: 1 });
    const resultado = await finalizarCompra(member.id, { metodoPagamento: "CARTAO" });
    expect(resultado.status).toBe("PAGO");

    const atualizado = await prisma.member.findUniqueOrThrow({ where: { id: member.id } });
    expect(atualizado.overallContratoAtivo).toBe(true);
    expect(atualizado.overallContratoVerificadoEm).not.toBeNull();
  });

  it("não checa o EVO de novo depois da primeira vez (resultado fica em cache)", async () => {
    const unit = await createTestUnit();
    const member = await createTestMember(unit.id, { evoMemberId: Math.floor(uniqueSuffix() / 5) * 5 });
    // Já verificado antes como "sem contrato" — mesmo que o mock "mudasse de ideia", o cache vale.
    await prisma.member.update({ where: { id: member.id }, data: { overallContratoAtivo: true, overallContratoVerificadoEm: new Date() } });
    const produto = await createTestProduct(unit.id, { credits: 1, requiresOverallContract: true });

    await adicionarAoCarrinho(member.id, { produtoId: produto.id, quantidade: 1 });
    const resultado = await finalizarCompra(member.id, { metodoPagamento: "CARTAO" });
    expect(resultado.status).toBe("PAGO");
  });
});

describe("Primeira experiência: 1 por CPF para sempre (PLANOS.md item 2)", () => {
  it("permite a primeira compra e recusa a segunda com o mesmo CPF, mesmo em outra conta", async () => {
    const unit = await createTestUnit();
    const cpf = `cpf-teste-${uniqueSuffix()}`;
    const produto = await createTestProduct(unit.id, { credits: 2, code: "CC EXPERIENCIA", maxUsosPorCpf: 1 });

    const member1 = await createTestMember(unit.id, { cpf });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    const primeira = await finalizarCompra(member1.id, { metodoPagamento: "CARTAO" });
    expect(primeira.status).toBe("PAGO");

    // Mesmo CPF, conta diferente — nao e so "1 por conta", e por CPF de verdade.
    const member2 = await createTestMember(unit.id, { cpf });
    await adicionarAoCarrinho(member2.id, { produtoId: produto.id, quantidade: 1 });
    await expect(finalizarCompra(member2.id, { metodoPagamento: "CARTAO" })).rejects.toThrow(/já foi usada/);
  });

  it("CPFs diferentes podem comprar cada um a sua primeira experiência", async () => {
    const unit = await createTestUnit();
    const produto = await createTestProduct(unit.id, { credits: 2, code: "CC EXPERIENCIA", maxUsosPorCpf: 1 });

    const member1 = await createTestMember(unit.id, { cpf: `cpf-${uniqueSuffix()}` });
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await expect(finalizarCompra(member1.id, { metodoPagamento: "CARTAO" })).resolves.toMatchObject({ status: "PAGO" });

    const member2 = await createTestMember(unit.id, { cpf: `cpf-${uniqueSuffix()}` });
    await adicionarAoCarrinho(member2.id, { produtoId: produto.id, quantidade: 1 });
    await expect(finalizarCompra(member2.id, { metodoPagamento: "CARTAO" })).resolves.toMatchObject({ status: "PAGO" });
  });
});

describe("Limite de 60 vagas de fundador na pré-venda (PLANOS.md item 3)", () => {
  it("bloqueia a compra de plano ilimitado quando o limite de fundadores já foi atingido", async () => {
    const unit = await createTestUnit();
    await prisma.settings.update({
      where: { unitId: unit.id },
      // Força a fase PRE_VENDA (bem antes da inauguração padrão) e um limite de 1 vaga só.
      data: { inauguracaoEm: new Date("2099-01-01"), founderLimiteIlimitados: 1 },
    });
    const produto = await createTestProduct(unit.id, { credits: null, creditRule: "UM_POR_DIA" });

    const member1 = await createTestMember(unit.id);
    await adicionarAoCarrinho(member1.id, { produtoId: produto.id, quantidade: 1 });
    await expect(finalizarCompra(member1.id, { metodoPagamento: "CARTAO" })).resolves.toMatchObject({ status: "PAGO" });

    const member2 = await createTestMember(unit.id);
    await adicionarAoCarrinho(member2.id, { produtoId: produto.id, quantidade: 1 });
    await expect(finalizarCompra(member2.id, { metodoPagamento: "CARTAO" })).rejects.toThrow(/vagas de fundador/);
  });
});
