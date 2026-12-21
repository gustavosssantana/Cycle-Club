import type { AulaExperimentalPublicaInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { formatSp, toSpDateString, toSpTimeString } from "../../lib/datetime.js";
import { listarAgenda, type AgendaItemDTO } from "../agenda/agenda.service.js";

/** Hoje só existe 1 unidade — a pagina publica (sem login) nao tem como escolher. */
async function getDefaultUnitId(): Promise<string> {
  return (await prisma.unit.findFirstOrThrow()).id;
}

export async function listarAgendaExperimental(data: string): Promise<AgendaItemDTO[]> {
  const unitId = await getDefaultUnitId();
  const itens = await listarAgenda(unitId, data);
  return itens.filter((i) => i.status === "ABERTA");
}

export async function agendarAulaExperimental(input: AulaExperimentalPublicaInput): Promise<{ idBooking: string }> {
  const session = await prisma.classSession.findUnique({ where: { id: input.sessionId }, include: { activity: true } });
  if (!session) throw AppError.naoEncontrado("Aula não encontrada.");
  if (session.status !== "AGENDADA") throw AppError.regraNegocio("Essa aula não está mais disponível.");

  const result = await getEvoClient().createExperimentalClass({
    name: input.nome,
    email: input.email,
    phone: input.telefone,
    idConfiguration: session.evoConfigurationId,
    date: toSpDateString(session.startsAt),
  });

  const { subject, bodyHtml } = await renderTemplate(session.unitId, "CONFIRMACAO_RESERVA", {
    nome: input.nome,
    aula: session.activity.name,
    data: formatSp(session.startsAt, "dd/MM/yyyy"),
    hora: toSpTimeString(session.startsAt),
  });
  await getMailer().send({ to: { email: input.email, name: input.nome }, subject, bodyHtml, template: "CONFIRMACAO_RESERVA" });

  return { idBooking: result.idBooking };
}
