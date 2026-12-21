import { prisma } from "../../lib/prisma.js";
import { getEvoClient } from "../../evo/index.js";

export async function avaliacaoFisica(memberId: string) {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  return getEvoClient().getFitnessAssessments(member.evoMemberId);
}

export async function meusTreinos(memberId: string) {
  const member = await prisma.member.findUniqueOrThrow({ where: { id: memberId } });
  return getEvoClient().getWorkouts(member.evoMemberId);
}
