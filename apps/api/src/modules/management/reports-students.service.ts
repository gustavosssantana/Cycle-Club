import { randomUUID } from "node:crypto";
import type { PeriodoQuery } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";
import { getMailer, renderTemplate } from "../../mailer/index.js";
import { addSpDays, spStartOfToday } from "../../lib/datetime.js";
import { resolvePeriodo } from "./period.js";

export async function quemNaoRenovou(unitId: string) {
  // So existe 1 unidade hoje — o MockEvoClient ja filtra globalmente.
  void unitId;
  return getEvoClient().getNotRenewed();
}

export interface AlunoSumidoDTO {
  memberId: string;
  nome: string;
  email: string;
  diasSemAula: number;
  ultimaAula: string | null;
}

export async function alunosSumidos(unitId: string, diasMinimo: number): Promise<AlunoSumidoDTO[]> {
  const cutoff = addSpDays(spStartOfToday(), -diasMinimo);

  const membros = await prisma.member.findMany({
    where: { unitId, active: true },
    include: { bookings: { where: { status: "PRESENTE" }, include: { session: true } } },
  });

  const resultado: AlunoSumidoDTO[] = [];
  for (const m of membros) {
    const datas = m.bookings.map((b) => b.session.startsAt.getTime());
    const ultima = datas.length ? new Date(Math.max(...datas)) : null;
    if (ultima && ultima >= cutoff) continue;
    const diasSemAula = ultima ? Math.floor((Date.now() - ultima.getTime()) / 86_400_000) : Infinity;
    resultado.push({ memberId: m.id, nome: m.name, email: m.email, diasSemAula, ultimaAula: ultima?.toISOString() ?? null });
  }
  return resultado.sort((a, b) => b.diasSemAula - a.diasSemAula);
}

export async function enviarCupomVolta(unitId: string, memberId: string): Promise<{ cupom: string }> {
  // SEGURANCA.md item A3: memberId vem da URL — sem checar a unidade, uma
  // gestão de outra unidade podia mandar cupom pro aluno de qualquer uma.
  const member = await prisma.member.findUnique({ where: { id: memberId } });
  if (!member || member.unitId !== unitId) throw AppError.naoEncontrado("Aluno não encontrado.");

  const coupon = await prisma.coupon.create({
    data: {
      unitId: member.unitId,
      code: `VOLTA-${randomUUID().slice(0, 6).toUpperCase()}`,
      type: "VALOR_FIXO",
      value: 1500,
      validUntil: addSpDays(spStartOfToday(), 30),
      maxUses: 1,
      source: "REATIVACAO",
      memberOnlyId: member.id,
    },
  });

  const { subject, bodyHtml } = await renderTemplate(member.unitId, "REATIVACAO", { nome: member.name, cupom: coupon.code });
  await getMailer().send({ to: { email: member.email, name: member.name }, subject, bodyHtml, template: "REATIVACAO" });

  return { cupom: coupon.code };
}

export interface FunilExperimentalDTO {
  agendou: number;
  compareceu: number;
  comprou: number;
}

export async function funilExperimental(unitId: string, periodo: PeriodoQuery): Promise<FunilExperimentalDTO> {
  const { de, ate } = resolvePeriodo(periodo);

  const bookingsExperimental = await prisma.booking.findMany({
    where: { source: "EXPERIMENTAL", session: { unitId }, createdAt: { gte: de, lt: ate } },
  });

  const emailsAgendaram = new Set(bookingsExperimental.map((b) => b.guestEmail).filter(Boolean) as string[]);
  const emailsCompareceram = new Set(bookingsExperimental.filter((b) => b.status === "PRESENTE").map((b) => b.guestEmail).filter(Boolean) as string[]);

  // MELHORIAS.md Fase 1: 1 consulta em lote em vez de 2 por e-mail dentro do loop.
  const membros = await prisma.member.findMany({
    where: { email: { in: [...emailsAgendaram] } },
    include: { sales: { where: { status: "PAGO" }, select: { id: true } } },
  });
  const comprou = membros.filter((m) => m.sales.length > 0).length;

  return { agendou: emailsAgendaram.size, compareceu: emailsCompareceram.size, comprou };
}
