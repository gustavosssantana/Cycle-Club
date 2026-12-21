import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { faseAtual, getFasesConfig, precoVigenteCents, produtoDisponivelNaFase } from "./pricing-phase.service.js";

export interface CarrinhoDTO {
  cartId: string;
  itens: Array<{ cartItemId: string; produtoId: string; nome: string; quantidade: number; precoUnitarioCents: number }>;
  cupom: { codigo: string; tipo: string; valor: number } | null;
  subtotalCents: number;
  descontoCents: number;
  totalCents: number;
}

async function getOrCreateOpenCart(memberId: string) {
  const existing = await prisma.cart.findFirst({
    where: { memberId, status: "ABERTO" },
    include: { items: { include: { product: true } }, coupon: true },
  });
  if (existing) return existing;
  return prisma.cart.create({
    data: { memberId, status: "ABERTO" },
    include: { items: { include: { product: true } }, coupon: true },
  });
}

function buildCartDTO(cart: Awaited<ReturnType<typeof getOrCreateOpenCart>>): CarrinhoDTO {
  const subtotalCents = cart.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
  let descontoCents = 0;
  if (cart.coupon) {
    // SEGURANCA.md item A4: nunca deixa o desconto passar do subtotal — um
    // cupom PERCENTUAL cadastrado por engano com valor > 100 não pode gerar
    // total negativo.
    descontoCents = Math.min(
      cart.coupon.type === "PERCENTUAL" ? Math.round(subtotalCents * (cart.coupon.value / 100)) : cart.coupon.value,
      subtotalCents,
    );
  }
  return {
    cartId: cart.id,
    itens: cart.items.map((i) => ({
      cartItemId: i.id,
      produtoId: i.productId,
      // AJUSTES-PREVENDA.md item 2: "CC ..." é só pra gestão/EVO — o
      // carrinho é tela do aluno.
      nome: i.product.publicName ?? i.product.name,
      quantidade: i.quantity,
      precoUnitarioCents: i.unitPriceCents,
    })),
    cupom: cart.coupon ? { codigo: cart.coupon.code, tipo: cart.coupon.type, valor: cart.coupon.value } : null,
    subtotalCents,
    descontoCents,
    totalCents: subtotalCents - descontoCents,
  };
}

export async function verCarrinho(memberId: string): Promise<CarrinhoDTO> {
  return buildCartDTO(await getOrCreateOpenCart(memberId));
}

export async function adicionarAoCarrinho(memberId: string, input: { produtoId: string; quantidade: number }): Promise<CarrinhoDTO> {
  const product = await prisma.product.findUnique({ where: { id: input.produtoId } });
  if (!product || !product.active) throw AppError.naoEncontrado("Produto não encontrado.");

  // PLANOS.md item 1: preco da fase atual, nunca o fixo do cadastro — e
  // alguns planos nao vendem na pre-venda (ex.: CC STUDIO MENSAL).
  const fase = faseAtual(await getFasesConfig(product.unitId));
  if (!produtoDisponivelNaFase(product, fase)) {
    throw AppError.regraNegocio("Esse plano ainda não está disponível para compra nesta fase.");
  }
  const precoCents = precoVigenteCents(product, fase);

  const cart = await getOrCreateOpenCart(memberId);
  const existingItem = cart.items.find((i) => i.productId === product.id);
  if (existingItem) {
    await prisma.cartItem.update({ where: { id: existingItem.id }, data: { quantity: existingItem.quantity + input.quantidade } });
  } else {
    await prisma.cartItem.create({
      data: { cartId: cart.id, productId: product.id, quantity: input.quantidade, unitPriceCents: precoCents },
    });
  }
  return verCarrinho(memberId);
}

export async function removerDoCarrinho(memberId: string, cartItemId: string): Promise<CarrinhoDTO> {
  const cart = await getOrCreateOpenCart(memberId);
  const item = cart.items.find((i) => i.id === cartItemId);
  if (!item) throw AppError.naoEncontrado("Item não encontrado no carrinho.");
  await prisma.cartItem.delete({ where: { id: cartItemId } });
  return verCarrinho(memberId);
}

export async function aplicarCupom(memberId: string, codigo: string): Promise<CarrinhoDTO> {
  const voucher = await getEvoClient().verifyVoucher(codigo);
  if (!voucher) throw AppError.regraNegocio("Cupom inválido, expirado ou já utilizado.");

  const couponRow = await prisma.coupon.findFirst({ where: { code: voucher.code } });
  if (!couponRow) throw AppError.regraNegocio("Cupom inválido, expirado ou já utilizado.");
  if (couponRow.memberOnlyId && couponRow.memberOnlyId !== memberId) {
    throw AppError.regraNegocio("Esse cupom não é válido para esta conta.");
  }

  const cart = await getOrCreateOpenCart(memberId);
  await prisma.cart.update({ where: { id: cart.id }, data: { couponId: couponRow.id } });
  return verCarrinho(memberId);
}

export async function removerCupom(memberId: string): Promise<CarrinhoDTO> {
  const cart = await getOrCreateOpenCart(memberId);
  await prisma.cart.update({ where: { id: cart.id }, data: { couponId: null } });
  return verCarrinho(memberId);
}

export async function getOpenCartForCheckout(memberId: string) {
  return getOrCreateOpenCart(memberId);
}
