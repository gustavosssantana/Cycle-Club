"use client";

import Image from "next/image";
import { useTheme } from "../../lib/theme-context";

/**
 * REDESIGN-4.md item 1: `logo.svg` é todo branco (pensado pra fundo
 * escuro) — no modo Dia, sobre `bg-base-elevated` claro, fica quase
 * invisível. `logo-color.svg` (magenta + roxo escuro) é a versão pensada
 * pra fundo claro. Troca pelo tema atual, não por onde está sendo usado.
 */
export function Logo({ className, width, height }: { className?: string; width: number; height: number }) {
  const { tema } = useTheme();
  return (
    <Image
      src={tema === "dia" ? "/logo-color.svg" : "/logo.svg"}
      alt="Cycle Club Overall"
      width={width}
      height={height}
      className={className}
      priority
    />
  );
}
