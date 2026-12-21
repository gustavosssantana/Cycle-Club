import type { DispararEmailInput } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getMailer } from "../../mailer/index.js";
import { alunosSumidos } from "./reports-students.service.js";

async function resolverDestinatarios(unitId: string, destinatarios: DispararEmailInput["destinatarios"]) {
  switch (destinatarios.tipo) {
    case "TODOS":
      return prisma.member.findMany({ where: { unitId, active: true } });

    case "PLANO":
      return prisma.member.findMany({
        where: { unitId, active: true, memberships: { some: { active: true, productId: destinatarios.planoId } } },
      });

    case "MODALIDADE":
      return prisma.member.findMany({
        where: { unitId, active: true, bookings: { some: { session: { activity: { modality: destinatarios.modalidade } } } } },
      });

    case "SUMIDOS": {
      const settings = await prisma.settings.findUniqueOrThrow({ where: { unitId } });
      const sumidos = await alunosSumidos(unitId, settings.missingStudentDays);
      return prisma.member.findMany({ where: { id: { in: sumidos.map((s) => s.memberId) } } });
    }

    case "ANIVERSARIANTES_MES": {
      const mesAtual = new Date().getMonth();
      const todos = await prisma.member.findMany({ where: { unitId, active: true } });
      return todos.filter((m) => m.birthDate.getMonth() === mesAtual);
    }

    default:
      return [];
  }
}

export async function previewDestinatarios(unitId: string, destinatarios: DispararEmailInput["destinatarios"]) {
  const membros = await resolverDestinatarios(unitId, destinatarios);
  return { total: membros.length, amostra: membros.slice(0, 10).map((m) => ({ nome: m.name, email: m.email })) };
}

export async function dispararEmail(unitId: string, input: DispararEmailInput): Promise<{ enviados: number }> {
  const membros = await resolverDestinatarios(unitId, input.destinatarios);
  const mailer = getMailer();

  for (const membro of membros) {
    await mailer.send({
      to: { email: membro.email, name: membro.name },
      subject: input.assunto,
      bodyHtml: input.corpo,
      template: "DISPARO_MANUAL",
    });
  }

  return { enviados: membros.length };
}

export async function historicoDeDisparos(unitId: string) {
  return prisma.emailMessage.findMany({
    where: { template: "DISPARO_MANUAL", toEmail: { in: (await prisma.member.findMany({ where: { unitId }, select: { email: true } })).map((m) => m.email) } },
    orderBy: { sentAt: "desc" },
    take: 200,
  });
}
