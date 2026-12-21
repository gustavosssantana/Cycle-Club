import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { logAudit } from "../audit/audit.service.js";

/**
 * SEGURANCA.md item A12 (LGPD): "rota para o aluno baixar seus dados" —
 * um resumo estruturado de tudo que guardamos sobre ele, sem incluir o
 * `passwordHash`. Fica registrado na auditoria (quem exportou os próprios
 * dados e quando), igual às exportações da gestão.
 */
export async function meusDados(memberId: string) {
  const member = await prisma.member.findUniqueOrThrow({
    where: { id: memberId },
    select: {
      unitId: true,
      name: true,
      email: true,
      cpf: true,
      phone: true,
      birthDate: true,
      createdAt: true,
      privacyConsentAt: true,
    },
  });

  const [bookings, sales, memberships, ratings] = await Promise.all([
    prisma.booking.findMany({
      where: { memberId },
      select: { status: true, createdAt: true, session: { select: { startsAt: true, activity: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.sale.findMany({
      where: { memberId },
      select: { totalCents: true, status: true, paymentMethod: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.memberMembership.findMany({
      where: { memberId },
      select: { startDate: true, endDate: true, creditsRemaining: true, product: { select: { name: true } } },
      orderBy: { startDate: "desc" },
    }),
    prisma.classRating.findMany({
      where: { memberId },
      select: { nota: true, comentario: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  await logAudit({
    unitId: member.unitId,
    actorType: "MEMBER",
    actorId: memberId,
    actorName: member.name,
    action: "EXPORTAR",
    entity: "Member",
    entityId: memberId,
    description: "Baixou os próprios dados (LGPD).",
  });

  return {
    perfil: {
      name: member.name,
      email: member.email,
      cpf: member.cpf,
      phone: member.phone,
      birthDate: member.birthDate,
      createdAt: member.createdAt,
      privacyConsentAt: member.privacyConsentAt,
    },
    reservas: bookings.map((b) => ({
      atividade: b.session.activity.name,
      data: b.session.startsAt,
      status: b.status,
      criadaEm: b.createdAt,
    })),
    compras: sales.map((s) => ({ valorCents: s.totalCents, status: s.status, metodoPagamento: s.paymentMethod, data: s.createdAt })),
    pacotesPlanos: memberships.map((m) => ({
      produto: m.product.name,
      inicio: m.startDate,
      fim: m.endDate,
      creditosRestantes: m.creditsRemaining,
    })),
    avaliacoesFeitas: ratings.map((r) => ({ nota: r.nota, comentario: r.comentario, data: r.createdAt })),
  };
}

/**
 * SEGURANCA.md item A12 (LGPD): "pedir exclusão (pode ser um pedido que
 * cai na gestão)" — não apaga a conta na hora (há obrigação legal de
 * guardar registro financeiro por um tempo); cria um pedido que a gestão
 * avalia e decide (`management/privacy-requests.service.ts`).
 */
export async function solicitarExclusao(memberId: string, motivo?: string): Promise<{ id: string }> {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId }, select: { unitId: true, name: true } });

  const pendente = await prisma.dataDeletionRequest.findFirst({ where: { memberId, status: "PENDENTE" } });
  if (pendente) throw AppError.conflito("Você já tem um pedido de exclusão em andamento.");

  const pedido = await prisma.dataDeletionRequest.create({
    data: { memberId, unitId: member.unitId, motivo },
  });

  await logAudit({
    unitId: member.unitId,
    actorType: "MEMBER",
    actorId: memberId,
    actorName: member.name,
    action: "CRIAR",
    entity: "DataDeletionRequest",
    entityId: pedido.id,
    description: "Pediu a exclusão da própria conta (LGPD).",
  });

  return { id: pedido.id };
}
