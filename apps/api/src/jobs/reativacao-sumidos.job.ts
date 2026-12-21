import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { addSpDays, spStartOfToday } from "../lib/datetime.js";
import { runJob, jaEnviadoRecentemente } from "./job-runner.js";

/** Aluno sem aula ha X dias (Settings.missingStudentDays) recebe e-mail com cupom (secao 6.4.6). */
export async function jobReativacaoSumidos(): Promise<void> {
  await runJob("REATIVACAO_SUMIDOS", async () => {
    const units = await prisma.unit.findMany({ include: { settings: true } });
    let enviados = 0;

    for (const unit of units) {
      if (!unit.settings) continue;
      const cutoff = addSpDays(spStartOfToday(), -unit.settings.missingStudentDays);

      const membros = await prisma.member.findMany({
        where: { active: true, unitId: unit.id },
        include: { bookings: { where: { status: "PRESENTE" }, include: { session: true } } },
      });

      for (const m of membros) {
        const datas = m.bookings.map((b) => b.session.startsAt.getTime());
        const ultima = datas.length ? new Date(Math.max(...datas)) : null;
        if (ultima && ultima >= cutoff) continue;
        if (await jaEnviadoRecentemente(m.email, "REATIVACAO", unit.settings.missingStudentDays)) continue;

        const coupon = await prisma.coupon.create({
          data: {
            unitId: m.unitId,
            code: `REATIVA-${randomUUID().slice(0, 6).toUpperCase()}`,
            type: "VALOR_FIXO",
            value: 1500,
            validUntil: addSpDays(spStartOfToday(), 30),
            maxUses: 1,
            source: "REATIVACAO",
            memberOnlyId: m.id,
          },
        });

        const { subject, bodyHtml } = await renderTemplate(m.unitId, "REATIVACAO", { nome: m.name, cupom: coupon.code });
        await getMailer().send({ to: { email: m.email, name: m.name }, subject, bodyHtml, template: "REATIVACAO" });
        enviados++;
      }
    }

    return `${enviados} e-mail(is) de reativação enviado(s)`;
  });
}
