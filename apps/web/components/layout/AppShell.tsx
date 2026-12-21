"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useSession } from "../../lib/session-context";
import { Avatar } from "../ui/Avatar";
import { Logo } from "../ui/Logo";
import { ThemeToggle } from "../ui/ThemeToggle";
import { Sidebar, type SidebarNavGroup } from "./Sidebar";
import { BottomNav, type BottomNavItem } from "./BottomNav";

export type { SidebarNavGroup, SidebarNavItem } from "./Sidebar";
export type { BottomNavItem } from "./BottomNav";

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "long",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

export function AppShell({
  role,
  navGroups,
  bottomNavItems,
  children,
}: {
  role: string;
  navGroups: SidebarNavGroup[];
  /** So aluno e professor tem navegacao inferior no celular (gestao usa so a gaveta). */
  bottomNavItems?: BottomNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, logout } = useSession();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    router.replace("/");
  }

  return (
    <div className="min-h-screen lg:pl-[238px]">
      <aside
        className={
          "fixed inset-y-0 left-0 z-30 w-[238px] -translate-x-full border-r border-borda transition-transform duration-200 lg:translate-x-0 " +
          (menuOpen ? "translate-x-0 shadow-[20px_0_100px_rgba(0,0,0,0.6)]" : "")
        }
      >
        <Sidebar groups={navGroups} onNavigate={() => setMenuOpen(false)} onLogout={handleLogout} />
      </aside>

      {menuOpen && (
        <button
          aria-label="Fechar menu"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-20 bg-black/60 lg:hidden"
        />
      )}

      <header className="sticky top-0 z-10 flex h-[76px] items-center justify-between gap-3 border-b border-borda bg-base-elevated/80 px-5 backdrop-blur sm:px-6 lg:h-[88px] lg:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className="flex min-h-touch min-w-touch items-center justify-center rounded-control text-texto lg:hidden"
          >
            {menuOpen ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}
          </button>
          <Logo width={124} height={54} className="h-10 w-auto lg:hidden" />
          <p className="hidden text-sm text-texto-suave lg:block">
            Studio / <strong className="font-bold text-texto">{role}</strong>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-texto-suave lg:block">{capitalize(WEEKDAY_FORMATTER.format(new Date()))}</span>
          <ThemeToggle />
          {user && (
            <>
              <Avatar name={user.nome} size={36} />
              <span className="hidden text-sm font-medium text-texto lg:block">{user.nome}</span>
            </>
          )}
        </div>
      </header>

      <main className={"mx-auto max-w-[1200px] px-5 py-7 sm:px-6 lg:px-10 lg:py-9" + (bottomNavItems ? " pb-32 lg:pb-9" : "")}>
        {children}
      </main>

      {bottomNavItems && <BottomNav items={bottomNavItems} />}
    </div>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
