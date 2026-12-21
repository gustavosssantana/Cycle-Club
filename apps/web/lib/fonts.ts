import localFont from "next/font/local";
import { Permanent_Marker } from "next/font/google";

/** Fonte da marca para toda a interface (textos e controles). */
export const montserrat = localFont({
  src: [
    { path: "../public/fonts/Montserrat-Regular.ttf", weight: "400", style: "normal" },
    { path: "../public/fonts/Montserrat-Bold.ttf", weight: "700", style: "normal" },
  ],
  variable: "--font-montserrat",
  display: "swap",
});

/**
 * Fonte de destaque da marca, só para chamadas curtas ("Batsand apenas em
 * chamadas curtas"). AJUSTES-PREVENDA.md item 1: a Batsand (fonte local)
 * não tem NENHUM glifo acentuado (conferido direto na tabela `cmap` do
 * arquivo — nem maiúsculo nem minúsculo), então todo "Ç/Ã/Õ/Ê/É" caía pra
 * fonte de fallback no meio da palavra ("INAUGURAção"). Trocada pela
 * Permanent Marker (Google Fonts), que cobre Latin-1 Supplement (inclui os
 * acentos do português) e mantém a pegada de "pincelada"/marcador grosso
 * pedida no REDESIGN.md.
 */
export const batsand = Permanent_Marker({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-batsand",
  display: "swap",
});
