"use client";

import clsx from "clsx";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "../../lib/theme-context";

/**
 * REDESIGN-4.md item 2: botão Dia/Noite — um ícone só (sol OU lua) que troca
 * com um giro+fade curto (200ms, igual ao resto das microanimações do
 * projeto). Mesmo componente em toda área logada e no site público.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { tema, alternarTema } = useTheme();
  const ehDia = tema === "dia";

  return (
    <button
      type="button"
      onClick={alternarTema}
      aria-label={ehDia ? "Mudar para modo noite" : "Mudar para modo dia"}
      title={ehDia ? "Modo noite" : "Modo dia"}
      className={clsx(
        "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-borda bg-base-elevated text-texto-suave transition-colors hover:text-texto",
        className,
      )}
    >
      <span className="relative block h-5 w-5">
        <Sun
          aria-hidden
          className={clsx(
            "absolute inset-0 h-5 w-5 text-aviso transition-all duration-200",
            ehDia ? "rotate-0 scale-100 opacity-100" : "rotate-90 scale-50 opacity-0",
          )}
        />
        <Moon
          aria-hidden
          className={clsx(
            "absolute inset-0 h-5 w-5 transition-all duration-200",
            ehDia ? "-rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100",
          )}
        />
      </span>
    </button>
  );
}
