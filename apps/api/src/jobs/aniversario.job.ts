import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { addSpDays, spStartOfToday, toSpDateString } from "../lib/datetime.js";
import { runJob, jaEnviadoRecentemente } from "./job-runner.js";

/** E-mail de parabens no aniversario, com cupom (secao 6.4.8 — a parte de marco de aulas fica em attendance.service.ts, no momento da presenca). */
export async function jobAniversario(): Promise<void> {
  await runJob("ANIVERSARIO", async () => {
    const hoje = spStartOfToday();
    // Mesma logica de live-roster.service.ts: compara os componentes "de
    // calendario" do nascimento (sem fuso, pois nao tem hora) com o dia de
    // hoje em SP.
    const [, mesStr, diaStr] = toSpDateString(hoje).split("-");

    const membros = await prisma.member.findMany({ where: { active: true } });
    const aniversariantes = membros.filter((m) => {
      const mes = (m.birthDate.getMonth() + 1).toString().padStart(2, "0");
      const dia = m.birthDate.getDate().toString().padStart(2, "0");
      return mes === mesStr && dia === diaStr;
    });

    let enviados = 0;
    for (const m of aniversariantes) {
      if (await jaEnviadoRecentemente(m.email, "ANIVERSARIO", 300)) continue;

      const coupon = await prisma.coupon.create({
        data: {
          unitId: m.unitId,
          code: `ANIVER-${randomUUID().slice(0, 6).toUpperCase()}`,
          type: "PERCENTUAL",
          value: 25,
          validUntil: addSpDays(hoje, 15),
          maxUses: 1,
          source: "ANIVERSARIO",
          memberOnlyId: m.id,
        },
      });

      const { subject, bodyHtml } = await renderTemplate(m.unitId, "ANIVERSARIO", { nome: m.name, cupom: coupon.code });
      await getMailer().send({ to: { email: m.email, name: m.name }, subject, bodyHtml, template: "ANIVERSARIO" });
      enviados++;
    }

    return `${enviados} e-mail(is) de aniversário enviado(s)`;
  });
}
