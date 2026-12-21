import type { EditarBikeInput } from "@cycle-club/shared";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";

export async function listarBikes(unitId: string) {
  return prisma.roomSpot.findMany({ where: { unitId }, orderBy: { number: "asc" } });
}

/** Editor do mapa da sala: posição, bike do professor e visibilidade. */
export async function editarBike(unitId: string, roomSpotId: string, input: EditarBikeInput) {
  const spot = await prisma.roomSpot.findUnique({ where: { id: roomSpotId } });
  if (!spot || spot.unitId !== unitId) throw AppError.naoEncontrado("Bike não encontrada.");
  return prisma.roomSpot.update({
    where: { id: roomSpotId },
    data: { row: input.row, col: input.col, isProfessorSpot: input.isProfessorSpot, visible: input.visible },
  });
}

export async function marcarBikeManutencao(unitId: string, roomSpotId: string, motivo?: string) {
  const spot = await prisma.roomSpot.findUnique({ where: { id: roomSpotId } });
  if (!spot || spot.unitId !== unitId) throw AppError.naoEncontrado("Bike não encontrada.");
  return prisma.roomSpot.update({ where: { id: roomSpotId }, data: { inMaintenance: true, maintenanceReason: motivo } });
}

export async function liberarBike(unitId: string, roomSpotId: string) {
  const spot = await prisma.roomSpot.findUnique({ where: { id: roomSpotId } });
  if (!spot || spot.unitId !== unitId) throw AppError.naoEncontrado("Bike não encontrada.");
  return prisma.roomSpot.update({ where: { id: roomSpotId }, data: { inMaintenance: false, maintenanceReason: null } });
}
