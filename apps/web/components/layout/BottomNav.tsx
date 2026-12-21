"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";

export interface BottomNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Rotas adicionais que tambem acendem esta aba (ex.: Perfil cobrindo as telas de evolucao). */
  matchPrefixes?: string[];
}

export function BottomNav({ items }: { items: BottomNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Menu principal"
      className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-borda bg-base-elevated/95 px-2 py-2 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "max(8px, env(safe-area-inset-bottom))" }}
    >
      {items.map((item) => {
        const active =
          pathname === item.href || item.matchPrefixes?.some((prefix) => pathname.startsWith(prefix));
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={clsx(
              "flex min-w-[52px] flex-col items-center gap-1 rounded-control px-1 py-1 text-[11px]",
              active ? "text-destaque" : "text-texto-suave",
            )}
          >
            <Icon className="h-[22px] w-[22px]" aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
