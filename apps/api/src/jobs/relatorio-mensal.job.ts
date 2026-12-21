import { prisma } from "../lib/prisma.js";
import { getMailer, renderTemplate } from "../mailer/index.js";
import { addSpDays, formatSp, spDateTime, spStartOfToday } from "../lib/datetime.js";
import { alunosSumidos } from "../modules/management/reports-students.service.js";
import { runJob, jaEnviadoRecentemente } from "./job-runner.js";
import { ACTIVE_BOOKING_STATUSES } from "../lib/booking-status.js";
import { percentualComUmaDecimal } from "../lib/occupancy.js";

/** Todo dia 1º, resumo do mes anterior para os admins (secao 6.4.9). */
export async function jobRelatorioMensal(): Promise<void> {
  await runJob("RELATORIO_MENSAL", async () => {
    const hoje = spStartOfToday();
    const inicioMesAtual = spDateTime(Number(formatSp(hoje, "yyyy")), Number(formatSp(hoje, "MM")), 1);
    const fimMesAnterior = inicioMesAtual;
    const inicioMesAnterior = addSpDays(inicioMesAtual, -1);
    const inicioMesAnteriorPrimeiroDia = spDateTime(
      Number(formatSp(inicioMesAnterior, "yyyy")),
      Number(formatSp(inicioMesAnterior, "MM")),
      1,
    );
    const nomeMes = formatSp(inicioMesAnteriorPrimeiroDia, "yyyy-MM");

    const units = await prisma.unit.findMany();
    let enviados = 0;

    for (const unit of units) {
      const [receita, sessions, novosAlunos, sumidos, admins] = await Promise.all([
        prisma.sale.aggregate({
          where: { member: { unitId: unit.id }, status: "PAGO", paidAt: { gte: inicioMesAnteriorPrimeiroDia, lt: fimMesAnterior } },
          _sum: { totalCents: true },
        }),
        prisma.classSession.findMany({
          where: { unitId: unit.id, startsAt: { gte: inicioMesAnteriorPrimeiroDia, lt: fimMesAnterior }, isSpecialEvent: false },
          // MELHORIAS.md Fase 1: usava uma lista de status sem FALTA_JUSTIFICADA
          // (divergia silenciosamente da lotação mostrada no painel/relatórios).
          include: { _count: { select: { bookings: { where: { status: { in: ACTIVE_BOOKING_STATUSES } } } } } },
        }),
        prisma.member.count({ where: { unitId: unit.id, createdAt: { gte: inicioMesAnteriorPrimeiroDia, lt: fimMesAnterior } } }),
        alunosSumidos(unit.id, 30),
        prisma.staffUser.findMany({ where: { unitId: unit.id, role: "ADMIN", active: true } }),
      ]);

      const lotacoes = sessions.filter((s) => s.capacity > 0).map((s) => s._count.bookings / s.capacity);
      const lotacaoMediaPercent = percentualComUmaDecimal(lotacoes.reduce((a, b) => a + b, 0), lotacoes.length);

      for (const admin of admins) {
        if (await jaEnviadoRecentemente(admin.email, "RELATORIO_MENSAL", 20)) continue;

        const { subject, bodyHtml } = await renderTemplate(unit.id, "RELATORIO_MENSAL", {
          mes: nomeMes,
          receita: `R$ ${((receita._sum.totalCents ?? 0) / 100).toFixed(2).replace(".", ",")}`,
          lotacao: `${lotacaoMediaPercent}%`,
          novosAlunos,
          sumidos: sumidos.length,
        });
        await getMailer().send({ to: { email: admin.email, name: admin.name }, subject, bodyHtml, template: "RELATORIO_MENSAL" });
        enviados++;
      }
    }

    return `${enviados} relatório(s) mensal(is) enviado(s)`;
  });
}
