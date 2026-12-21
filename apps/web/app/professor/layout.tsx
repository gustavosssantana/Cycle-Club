"use client";

import { usePathname } from "next/navigation";
import { BarChart3, Calendar, Clock, Repeat } from "lucide-react";
import { RoleGuard } from "../../components/layout/RoleGuard";
import { AppShell, type SidebarNavGroup, type BottomNavItem } from "../../components/layout/AppShell";

const NAV_GROUPS: SidebarNavGroup[] = [
  {
    label: "Professor",
    items: [
      { href: "/professor", label: "Minhas turmas", icon: Calendar },
      { href: "/professor/ajustes", label: "Ajustes de horário", icon: Clock },
      { href: "/professor/substituicoes", label: "Substituições", icon: Repeat },
      { href: "/professor/desempenho", label: "Meu desempenho", icon: BarChart3 },
    ],
  },
];

const BOTTOM_NAV: BottomNavItem[] = [
  { href: "/professor", label: "Turmas", icon: Calendar },
  { href: "/professor/ajustes", label: "Ajustes", icon: Clock },
  { href: "/professor/substituicoes", label: "Substituições", icon: Repeat },
  { href: "/professor/desempenho", label: "Desempenho", icon: BarChart3 },
];

/** Login e publico: nao pode ficar atras do RoleGuard (ver aluno/layout.tsx). */
const PUBLIC_PATHS = ["/professor/login"];

export default function ProfessorLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (PUBLIC_PATHS.includes(pathname)) return <>{children}</>;

  return (
    <RoleGuard allow={["PROFESSOR"]} loginHref="/professor/login">
      <AppShell role="Professor" navGroups={NAV_GROUPS} bottomNavItems={BOTTOM_NAV}>
        {children}
      </AppShell>
    </RoleGuard>
  );
}
