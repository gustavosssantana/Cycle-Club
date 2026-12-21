import { fileURLToPath } from "node:url";
import path from "node:path";
import { mkdir } from "node:fs/promises";

/**
 * PLANOS.md item 3: galeria "Fotos do projeto" — upload da gestão guardado
 * em disco (sem servico de nuvem, igual ao resto do projeto: "o cliente
 * tem servidor próprio"). Servido estaticamente em `/uploads/...`.
 */
export const UPLOADS_DIR = path.resolve(fileURLToPath(new URL("../../uploads", import.meta.url)));
export const PROJECT_PHOTOS_DIR = path.join(UPLOADS_DIR, "project-photos");

export async function ensureUploadsDirs(): Promise<void> {
  await mkdir(PROJECT_PHOTOS_DIR, { recursive: true });
}
