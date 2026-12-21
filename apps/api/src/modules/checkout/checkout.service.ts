import type { FinalizarCompraInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { getOpenCartForCheckout } from "./cart.service.js";
import { processarIndicacaoNaPrimeiraCompra } from "../student/referral.service.js";
import { assertSemConflitoDeHorario } from "../agenda/booking.service.js";
import { confirmarVendaPaga } from "./sale-confirmation.service.js";
import { validarRegrasDeCompra } from "./purchase-rules.service.js";
import { ACTIVE_BOOKING_STATUSES } from "../../lib/booking-status.js";

export interface FinalizarCompraResultado {
  saleId: string;
  status: string;
  totalCents: number;
  pix?: { qrCodeBase64: string; copyPaste: string; expiresAt: string };
}

export async function finalizarCompra(memberId: string, input: FinalizarCompraInput): Promise<FinalizarCompraResultado> {
  const cart = await getOpenCartForCheckout(memberId);
  if (cart.items.length === 0) throw AppError.regraNegocio("Seu carrinho está vazio.");

  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  await validarRegrasDeCompra(member, cart.items);
  const evoClient = getEvoClient();

  const sale = await evoClient.createSale({
    idMember: member.evoMemberId,
    items: cart.items.map((i) => ({ idMembership: i.product.evoMembershipId ?? undefined, quantity: i.quantity, unitPrice: i.unitPriceCents / 100 })),
    voucherCode: cart.coupon?.code,
    paymentMethod: input.metodoPagamento,
  });

  // Em mock, `sale.idSale` já É o id da linha local (o MockEvoClient cria a
  // venda direto no nosso banco, como já fazia). Em live, é o id da venda
  // NO EVO — a linha local ainda não existe (`HttpEvoClient.createSale` só
  // fala com a rede), criamos agora, guardando o id do EVO à parte
  // (`evoSaleId`), igual ao padrão do `Booking.evoBookingId` (OPCAO-B.md
  // item 5 — "financeiro completo no nosso sistema").
  const saleExistente = await prisma.sale.findUnique({ where: { id: sale.idSale } });
  let saleId: string;
  if (saleExistente) {
    saleId = saleExistente.id;
  } else {
    const novaSale = await prisma.sale.create({
      data: {
        memberId,
        cartId: cart.id,
        evoSaleId: sale.idSale,
        totalCents: Math.round(sale.total * 100),
        paymentMethod: input.metodoPagamento,
        status: "PENDENTE",
        couponId: cart.coupon?.id,
        nextPollAt: input.metodoPagamento === "PIX" ? new Date(Date.now() + 60_000) : null,
        items: { create: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity, unitPriceCents: i.unitPriceCents })) },
      },
    });
    await prisma.receivable.create({
      data: {
        memberId,
        saleId: novaSale.id,
        amountCents: novaSale.totalCents,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        status: "PENDENTE",
      },
    });
    saleId = novaSale.id;
    if (sale.status === "PAGO") await confirmarVendaPaga(saleId);
  }

  await prisma.cart.update({ where: { id: cart.id }, data: { status: "FINALIZADO" } });

  for (const item of cart.items) {
    if (item.product.type === "EVENTO_ESPECIAL") {
      // O pagamento já foi confirmado pelo EvoClient acima — se a reserva
      // automática falhar (evento esgotou entre o carrinho e o checkout, ou
      // o aluno já tem outro compromisso nesse horário), não desfazemos a
      // venda (fora do escopo reverter pagamento aqui), mas o erro não pode
      // ficar completamente invisível: ao menos registrado no log do
      // servidor, para dar suporte a quem comprou e não recebeu a vaga.
      await bookSpecialEventForMember(memberId, item.productId).catch((err) => {
        console.error(`[checkout] reserva automática do evento especial falhou (sale ${sale.idSale}, member ${memberId}):`, err);
      });
    }
  }

  if (sale.status === "PAGO") {
    await processarIndicacaoNaPrimeiraCompra(memberId, input.codigoIndicacao);
  }

  const { subject, bodyHtml } = await renderTemplate(member.unitId, "CONFIRMACAO_COMPRA", {
    nome: member.name,
    // AJUSTES-PREVENDA.md item 2: "CC ..." é só pra gestão/EVO — o e-mail de
    // confirmação de compra é pro aluno.
    produto: cart.items.map((i) => i.product.publicName ?? i.product.name).join(", "),
    valor: `R$ ${(sale.total).toFixed(2).replace(".", ",")}`,
  });
  await getMailer().send({ to: { email: member.email, name: member.name }, subject, bodyHtml, template: "CONFIRMACAO_COMPRA" });

  const result: FinalizarCompraResultado = { saleId, status: sale.status, totalCents: Math.round(sale.total * 100) };
  if (sale.status === "PENDENTE" && input.metodoPagamento === "PIX") {
    const pix = await evoClient.getPixQrCode(sale.idSale);
    result.pix = pix;
  }
  return result;
}

async function bookSpecialEventForMember(memberId: string, productId: string): Promise<void> {
  const specialEvent = await prisma.specialEvent.findUnique({ where: { productId } });
  if (!specialEvent) return;

  const session = await prisma.classSession.findUniqueOrThrow({ where: { id: specialEvent.sessionId } });
  const occupied = await prisma.booking.count({ where: { sessionId: session.id, status: { in: ACTIVE_BOOKING_STATUSES } } });
  if (occupied >= session.capacity) throw AppError.regraNegocio("Esse evento está com ingressos esgotados.");

  await assertSemConflitoDeHorario(memberId, session);

  await prisma.booking.create({
    data: { sessionId: session.id, memberId, status: "RESERVADA", source: "EVENTO" },
  });
}
