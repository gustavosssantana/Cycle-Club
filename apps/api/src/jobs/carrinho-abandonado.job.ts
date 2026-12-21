import { prisma } from "../lib/prisma.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { runJob } from "./job-runner.js";

/** Carrinho parado ha 2h+ gera um e-mail de lembrete (secao 6.4.4). */
export async function jobCarrinhoAbandonado(): Promise<void> {
  await runJob("CARRINHO_ABANDONADO", async () => {
    const cutoff = new Date(Date.now() - 2 * 60 * 60_000);
    const carrinhos = await prisma.cart.findMany({
      where: { status: "ABERTO", updatedAt: { lt: cutoff }, abandonedEmailSentAt: null, items: { some: {} } },
      include: { member: true },
    });

    for (const cart of carrinhos) {
      const { subject, bodyHtml } = await renderTemplate(cart.member.unitId, "CARRINHO_ABANDONADO", { nome: cart.member.name });
      await getMailer().send({ to: { email: cart.member.email, name: cart.member.name }, subject, bodyHtml, template: "CARRINHO_ABANDONADO" });
      await prisma.cart.update({ where: { id: cart.id }, data: { abandonedEmailSentAt: new Date() } });
    }

    return `${carrinhos.length} lembrete(s) de carrinho enviado(s)`;
  });
}
