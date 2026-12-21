import type { TemaPlaylistInput } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { assertTeacherOwnsSession } from "./classes.service.js";

export async function atualizarTemaPlaylist(staffId: string, sessionId: string, input: TemaPlaylistInput) {
  await assertTeacherOwnsSession(staffId, sessionId);
  return prisma.classSession.update({
    where: { id: sessionId },
    data: { theme: input.tema, playlistUrl: input.playlistUrl || null },
  });
}

/** Tema/playlist ja salvos da aula, para a tela do professor pre-carregar o formulario. */
export async function buscarTemaPlaylist(staffId: string, sessionId: string): Promise<{ tema: string; playlistUrl: string }> {
  await assertTeacherOwnsSession(staffId, sessionId);
  const session = await prisma.classSession.findUniqueOrThrow({ where: { id: sessionId }, select: { theme: true, playlistUrl: true } });
  return { tema: session.theme ?? "", playlistUrl: session.playlistUrl ?? "" };
}
