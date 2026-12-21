import { prisma } from "../lib/prisma.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { addSpDays, spStartOfToday } from "../lib/datetime.js";
import { runJob, jaEnviadoRecentemente } from "./job-runner.js";

/** Avisa quando resta 1 crédito ou faltam 5 dias para vencer (secao 6.4.5). */
export async function jobCreditosVencendo(): Promise<void> {
  await runJob("CREDITOS_VENCENDO", async () => {
    const hoje = spStartOfToday();
    const limiteVencimento = addSpDays(hoje, 5);

    const acabando = await prisma.memberMembership.findMany({
      where: { active: true, creditsRemaining: 1, endDate: { gte: hoje } },
      include: { member: true },
    });
    const vencendo = await prisma.memberMembership.findMany({
      where: { active: true, endDate: { gte: hoje, lte: limiteVencimento }, creditsRemaining: { not: 1 } },
      include: { member: true },
    });

    let enviados = 0;
    for (const mm of acabando) {
      if (await jaEnviadoRecentemente(mm.member.email, "CREDITO_ACABANDO", 7)) continue;
      const { subject, bodyHtml } = await renderTemplate(mm.member.unitId, "CREDITO_ACABANDO", { nome: mm.member.name });
      await getMailer().send({ to: { email: mm.member.email, name: mm.member.name }, subject, bodyHtml, template: "CREDITO_ACABANDO" });
      enviados++;
    }
    for (const mm of vencendo) {
      if (mm.creditsRemaining === null || mm.creditsRemaining <= 0) continue;
      if (await jaEnviadoRecentemente(mm.member.email, "CREDITO_VENCENDO", 5)) continue;
      const dias = Math.ceil((mm.endDate.getTime() - Date.now()) / 86_400_000);
      const { subject, bodyHtml } = await renderTemplate(mm.member.unitId, "CREDITO_VENCENDO", { nome: mm.member.name, dias });
      await getMailer().send({ to: { email: mm.member.email, name: mm.member.name }, subject, bodyHtml, template: "CREDITO_VENCENDO" });
      enviados++;
    }

    return `${enviados} aviso(s) de crédito enviado(s)`;
  });
}
