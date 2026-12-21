import type { AtualizarConfiguracoesInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";

export async function getConfiguracoes(unitId: string) {
  const settings = await prisma.settings.findUniqueOrThrow({ where: { unitId } });
  return {
    ...settings,
    automacoesAtivas: JSON.parse(settings.automationsEnabled || "{}"),
    evoAtividadeFiltro: settings.evoActivityFilterName,
    evoContratosPermitidos: JSON.parse(settings.evoContractAllowlist || "[]"),
    sincronizarPresencaComEvo: settings.syncAttendanceToEvo,
    estimativaChamadasPresencaPorMes: await estimarChamadasPresencaPorMes(unitId),
  };
}

/**
 * OPCAO-B.md item 7: "mostre na tela quantas chamadas isso gasta por mês"
 * — usa o volume real de presenças marcadas nos últimos 30 dias (não um
 * chute), × 2 chamadas (status + fitcoins), pra dar um número honesto.
 */
async function estimarChamadasPresencaPorMes(unitId: string): Promise<number> {
  const trintaDiasAtras = new Date(Date.now() - 30 * 24 * 60 * 60_000);
  const presencas = await prisma.booking.count({
    where: { status: "PRESENTE", attendanceSetAt: { gte: trintaDiasAtras }, session: { unitId } },
  });
  return presencas * 2;
}

export async function atualizarConfiguracoes(unitId: string, input: AtualizarConfiguracoesInput) {
  const atual = await prisma.settings.findUniqueOrThrow({ where: { unitId } });
  const automacoesAtivas = input.automacoesAtivas
    ? JSON.stringify({ ...JSON.parse(atual.automationsEnabled || "{}"), ...input.automacoesAtivas })
    : undefined;

  return prisma.settings.update({
    where: { unitId },
    data: {
      cancellationHours: input.prazoCancelamentoHoras,
      pointsPerClass: input.pontosPorAula,
      missingStudentDays: input.diasAlunoSumido,
      reminderHours: input.lembreteAulaHoras,
      automationsEnabled: automacoesAtivas,
      evoActivityFilterName: input.evoAtividadeFiltro,
      evoContractAllowlist: input.evoContratosPermitidos ? JSON.stringify(input.evoContratosPermitidos) : undefined,
      syncAttendanceToEvo: input.sincronizarPresencaComEvo,
    },
  });
}

export async function listarTextosEmail(unitId: string) {
  return prisma.emailTemplateText.findMany({ where: { unitId }, orderBy: { template: "asc" } });
}

export async function atualizarTextoEmail(unitId: string, template: string, input: { subject: string; bodyHtml: string }) {
  const existente = await prisma.emailTemplateText.findUnique({ where: { unitId_template: { unitId, template } } });
  if (!existente) throw AppError.naoEncontrado("Modelo de e-mail não encontrado.");
  return prisma.emailTemplateText.update({ where: { id: existente.id }, data: { subject: input.subject, bodyHtml: input.bodyHtml } });
}
