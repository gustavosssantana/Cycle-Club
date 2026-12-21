#!/usr/bin/env node
// REDESIGN-4.md item 1/5(f): os ícones do PWA (gerados na MELHORIAS.md Fase
// 6) usavam o magenta provisório (#FF0F6B) — este script troca só esse tom
// pelo magenta oficial da marca (#EC0A67), pixel a pixel, mantendo recorte,
// fundo e todo o resto exatamente iguais.
import sharp from "sharp";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = path.resolve(__dirname, "../public/icons");

const PARES = [
  // Magenta provisório -> Magenta Cycle oficial.
  { antigo: { r: 255, g: 15, b: 107 }, novo: { r: 236, g: 10, b: 103 }, tolerancia: 40 },
  // Fundo provisório (#09080E) -> Escuro Cycle oficial (#161420, um pouco mais claro).
  { antigo: { r: 9, g: 8, b: 14 }, novo: { r: 22, g: 20, b: 32 }, tolerancia: 15 },
];

const arquivos = ["icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"];

function perto(a, b, tolerancia) {
  return Math.abs(a - b) <= tolerancia;
}

for (const arquivo of arquivos) {
  const caminho = path.join(ICONS_DIR, arquivo);
  const img = sharp(caminho);
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

  let trocados = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    for (const { antigo, novo, tolerancia } of PARES) {
      if (perto(r, antigo.r, tolerancia) && perto(g, antigo.g, tolerancia) && perto(b, antigo.b, tolerancia)) {
        data[i] = novo.r;
        data[i + 1] = novo.g;
        data[i + 2] = novo.b;
        trocados++;
        break;
      }
    }
  }

  await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } })
    .png()
    .toFile(caminho);

  console.log(`${arquivo}: ${trocados} pixels recoloridos (${info.width}x${info.height})`);
}
