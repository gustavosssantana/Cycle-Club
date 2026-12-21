import { prisma } from "../lib/prisma.js";
import { getEvoClient } from "../evo/index.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { toSpTimeString } from "../lib/datetime.js";
import { runJob } from "./job-runner.js";

const JANELA_MIN = 15; // mesma cadencia do agendamento do job no scheduler.ts

/** Lembrete X horas antes da aula (secao 6.4.2) — tambem espelha no push do EVO (6.4.10). */
export async function jobLembreteAula(): Promise<void> {
  await runJob("LEMBRETE_AULA", async () => {
    const units = await prisma.unit.findMany({ include: { settings: true } });
    const evoClient = getEvoClient();
    let total = 0;

    for (const unit of units) {
      if (!unit.settings) continue;
      const inicioJanela = new Date(Date.now() + unit.settings.reminderHours * 60 * 60_000);
      const fimJanela = new Date(inicioJanela.getTime() + JANELA_MIN * 60_000);

      const bookings = await prisma.booking.findMany({
        where: {
          status: "RESERVADA",
          memberId: { not: null },
          reminderSentAt: null,
          session: { unitId: unit.id, status: "AGENDADA", startsAt: { gte: inicioJanela, lt: fimJanela } },
        },
        include: { member: true, session: { include: { activity: true } } },
      });

      for (const b of bookings) {
        if (!b.member) continue;
        const vars = { nome: b.member.name, aula: b.session.activity.name, hora: toSpTimeString(b.session.startsAt) };
        const { subject, bodyHtml } = await renderTemplate(b.member.unitId, "LEMBRETE_AULA", vars);
        await getMailer().send({ to: { email: b.member.email, name: b.member.name }, subject, bodyHtml, template: "LEMBRETE_AULA" });
        await evoClient.sendPush(b.member.evoMemberId, `Sua aula de ${b.session.activity.name} começa às ${toSpTimeString(b.session.startsAt)}.`);
        await prisma.booking.update({ where: { id: b.id }, data: { reminderSentAt: new Date() } });
      }
      total += bookings.length;
    }

    return `${total} lembrete(s) enviado(s)`;
  });
}
