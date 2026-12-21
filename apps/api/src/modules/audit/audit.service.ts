import { prisma } from "../../lib/prisma.js";
import type { AuditAction } from "@cycle-club/shared";

export interface LogAuditParams {
  unitId: string;
  actorType: "MEMBER" | "STAFF" | "SYSTEM";
  actorId?: string;
  actorName: string;
  action: AuditAction;
  entity: string;
  entityId?: string;
  description: string;
  metadata?: Record<string, unknown>;
}

/**
 * Lista o log de auditoria (secao 6.3.18 do CLAUDE.md), mais recente
 * primeiro. MELHORIAS.md Fase 1: `pagina` pagina sobre o `take` fixo —
 * sem isso, registros mais antigos que os primeiros 200 nunca eram
 * alcançáveis pela API.
 */
export async function listarAuditLog(unitId: string, limite = 200, pagina = 1) {
  return prisma.auditLog.findMany({
    where: { unitId },
    orderBy: { createdAt: "desc" },
    take: limite,
    skip: (pagina - 1) * limite,
  });
}

/** Grava uma linha no log de auditoria (secao 6.3.18 do CLAUDE.md). */
export async function logAudit(params: LogAuditParams): Promise<void> {
  await prisma.auditLog.create({
    data: {
      unitId: params.unitId,
      actorType: params.actorType,
      actorId: params.actorId,
      actorName: params.actorName,
      action: params.action,
      entity: params.entity,
      entityId: params.entityId,
      description: params.description,
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
    },
  });
}
