"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { LogOut, type LucideIcon } from "lucide-react";
import { Logo } from "../ui/Logo";

export interface SidebarNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface SidebarNavGroup {
  label: string;
  items: SidebarNavItem[];
}

export function Sidebar({
  groups,
  onNavigate,
  onLogout,
}: {
  groups: SidebarNavGroup[];
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-base-elevated">
      <Link href="/" className="block border-b border-borda px-7 py-5" onClick={onNavigate}>
        <Logo width={146} height={72} className="h-14 w-auto" />
      </Link>
      <nav className="flex-1 overflow-y-auto px-3.5 py-4">
        {groups.map((group) => (
          <div key={group.label} className="mb-1">
            {/* REDESIGN-3.md item 2: #80728f sobre o fundo da barra lateral
                dava só 4.35:1 (abaixo do mínimo de 4.5:1 do WCAG AA,
                confirmado com axe-core) — texto-suave (#ADA4BC) já é usado
                em todo o resto do site e passa com folga. */}
            <p className="mx-3.5 mb-2 mt-5 text-[11px] font-bold uppercase tracking-[0.12em] text-texto-suave first:mt-0">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={clsx(
                    "relative my-0.5 flex items-center gap-3 rounded-[9px] px-3.5 py-3 text-sm leading-tight transition",
                    active ? "bg-destaque/15 text-texto" : "text-texto-suave hover:bg-raised hover:text-texto",
                  )}
                >
                  {active && <span className="absolute left-0 h-5 w-[3px] rounded-full bg-destaque" aria-hidden />}
                  <Icon className={clsx("h-5 w-5 shrink-0", active && "text-destaque")} aria-hidden />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-borda p-5">
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-touch w-full items-center gap-3 rounded-[9px] px-3.5 py-3 text-sm text-texto-suave hover:bg-raised hover:text-texto"
        >
          <LogOut className="h-5 w-5" aria-hidden /> Sair
        </button>
      </div>
    </div>
  );
}
