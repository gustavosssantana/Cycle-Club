import { randomUUID } from "node:crypto";
import { writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { AppError } from "@cycle-club/shared";
import { prisma } from "../../lib/prisma.js";
import { PROJECT_PHOTOS_DIR } from "../../lib/uploads.js";

const MIME_EXT: Record<string, string> = {
  "image/webp": ".webp",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

/**
 * PLANOS.md item 3: galeria "Fotos do projeto" — upload da gestão. Não
 * reconvertemos a imagem pra WebP no servidor (evita depender de uma lib
 * nativa de imagem so pra isso, ver DECISIONS.md); aceitamos WebP/JPEG/PNG
 * como veio e deixamos claro na tela da gestão que WebP é o formato
 * recomendado (mais leve). O `loading="lazy"` do componente público cobre
 * a parte de carregamento otimizado que não depende de reconversão.
 */
export async function criarFotoProjeto(
  unitId: string,
  input: { mimeType: string; buffer: Buffer; caption?: string },
): Promise<{ id: string; url: string }> {
  const ext = MIME_EXT[input.mimeType];
  if (!ext) throw AppError.regraNegocio("Envie uma imagem WebP, JPEG ou PNG.");

  const fileName = `${randomUUID()}${ext}`;
  await writeFile(path.join(PROJECT_PHOTOS_DIR, fileName), input.buffer);

  const ultima = await prisma.projectPhoto.findFirst({ where: { unitId }, orderBy: { order: "desc" } });
  const foto = await prisma.projectPhoto.create({
    data: { unitId, url: `/uploads/project-photos/${fileName}`, caption: input.caption, order: (ultima?.order ?? -1) + 1 },
  });
  return { id: foto.id, url: foto.url };
}

export async function listarFotosProjeto(unitId: string) {
  return prisma.projectPhoto.findMany({ where: { unitId }, orderBy: { order: "asc" } });
}

export async function removerFotoProjeto(unitId: string, photoId: string): Promise<void> {
  const foto = await prisma.projectPhoto.findUnique({ where: { id: photoId } });
  if (!foto || foto.unitId !== unitId) throw AppError.naoEncontrado("Foto não encontrada.");

  await prisma.projectPhoto.delete({ where: { id: photoId } });
  const fileName = foto.url.split("/").pop();
  if (fileName) {
    await unlink(path.join(PROJECT_PHOTOS_DIR, fileName)).catch(() => {
      // Arquivo já pode ter sido removido manualmente - não impede apagar o registro.
    });
  }
}
