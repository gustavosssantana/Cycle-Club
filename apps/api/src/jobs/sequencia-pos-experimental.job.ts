import { prisma } from "../lib/prisma.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { runJob, jaEnviadoRecentemente } from "./job-runner.js";

const ETAPAS: Array<{ dias: number; template: "POS_EXPERIMENTAL_D1" | "POS_EXPERIMENTAL_D3" | "POS_EXPERIMENTAL_D7" }> = [
  { dias: 1, template: "POS_EXPERIMENTAL_D1" },
  { dias: 3, template: "POS_EXPERIMENTAL_D3" },
  { dias: 7, template: "POS_EXPERIMENTAL_D7" },
];

/** D+1, D+3, D+7 apos a aula experimental, se ainda nao comprou (secao 6.4.7). */
export async function jobSequenciaPosExperimental(): Promise<void> {
  await runJob("SEQUENCIA_POS_EXPERIMENTAL", async () => {
    let enviados = 0;

    for (const etapa of ETAPAS) {
      const inicio = new Date(Date.now() - (etapa.dias + 1) * 86_400_000);
      const fim = new Date(Date.now() - etapa.dias * 86_400_000);

      const bookings = await prisma.booking.findMany({
        where: { source: "EXPERIMENTAL", createdAt: { gte: inicio, lt: fim }, guestEmail: { not: null } },
        include: { session: true },
      });

      // MELHORIAS.md Fase 1: 1 consulta em lote em vez de 1 por booking dentro do loop.
      const emails = [...new Set(bookings.map((b) => b.guestEmail).filter(Boolean) as string[])];
      const compradores = await prisma.member.findMany({
        where: { email: { in: emails } },
        include: { sales: { where: { status: "PAGO" }, select: { id: true } } },
      });
      const emailsQueJaCompraram = new Set(compradores.filter((m) => m.sales.length > 0).map((m) => m.email));

      for (const b of bookings) {
        if (!b.guestEmail) continue;
        if (emailsQueJaCompraram.has(b.guestEmail)) continue;
        if (await jaEnviadoRecentemente(b.guestEmail, etapa.template, etapa.dias)) continue;

        const { subject, bodyHtml } = await renderTemplate(b.session.unitId, etapa.template, { nome: b.guestName ?? "" });
        await getMailer().send({ to: { email: b.guestEmail, name: b.guestName ?? undefined }, subject, bodyHtml, template: etapa.template });
        enviados++;
      }
    }

    return `${enviados} e-mail(is) pós-experimental enviado(s)`;
  });
}
