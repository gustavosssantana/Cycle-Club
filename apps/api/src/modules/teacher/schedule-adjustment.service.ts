import type { AjustarHorarioInput } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { parseSpDateAndTime } from "../../lib/datetime.js";
import { assertTeacherOwnsSession } from "./classes.service.js";

export async function pedirAjusteHorario(staffId: string, input: AjustarHorarioInput) {
  await assertTeacherOwnsSession(staffId, input.sessionId);

  return prisma.scheduleAdjustment.create({
    data: {
      sessionId: input.sessionId,
      requestedById: staffId,
      novaData: input.novaData ? parseSpDateAndTime(input.novaData, "00:00") : undefined,
      novoHorarioInicio: input.novoHorarioInicio,
      motivo: input.motivo,
    },
  });
}

export async function meusPedidosDeAjuste(staffId: string) {
  return prisma.scheduleAdjustment.findMany({
    where: { requestedById: staffId },
    include: { session: { include: { activity: true } } },
    orderBy: { createdAt: "desc" },
  });
}
