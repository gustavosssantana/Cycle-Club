"use client";

import { usePathname } from "next/navigation";
import {
  Award,
  BarChart3,
  Calendar,
  Gift,
  HeartPulse,
  Home,
  QrCode,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  User,
  Wallet,
} from "lucide-react";
import { RoleGuard } from "../../components/layout/RoleGuard";
import { AppShell, type SidebarNavGroup, type BottomNavItem } from "../../components/layout/AppShell";

const NAV_GROUPS: SidebarNavGroup[] = [
  {
    label: "Treinar",
    items: [
      { href: "/aluno", label: "Agenda", icon: Calendar },
      { href: "/aluno/historico", label: "Minhas reservas", icon: Ticket },
      { href: "/aluno/loja", label: "Loja", icon: ShoppingBag },
      { href: "/aluno/carrinho", label: "Carrinho", icon: ShoppingCart },
      { href: "/aluno/carteirinha", label: "Carteirinha", icon: QrCode },
    ],
  },
  {
    label: "Minha evolução",
    items: [
      { href: "/aluno/planos", label: "Meus planos", icon: Wallet },
      { href: "/aluno/estatisticas", label: "Estatísticas", icon: BarChart3 },
      { href: "/aluno/meu-mes", label: "Meu mês no Cycle", icon: Sparkles },
      { href: "/aluno/conquistas", label: "Conquistas", icon: Award },
      { href: "/aluno/ranking", label: "Ranking do mês", icon: Trophy },
      { href: "/aluno/pontos", label: "Pontos", icon: Star },
      { href: "/aluno/indicacao", label: "Indique um amigo", icon: Gift },
      { href: "/aluno/avaliacao-fisica", label: "Avaliação física", icon: HeartPulse },
      { href: "/aluno/treinos", label: "Treinos", icon: BarChart3 },
    ],
  },
];

const BOTTOM_NAV: BottomNavItem[] = [
  { href: "/aluno", label: "Início", icon: Home },
  { href: "/aluno/historico", label: "Reservas", icon: Ticket },
  { href: "/aluno/loja", label: "Loja", icon: ShoppingBag },
  {
    href: "/aluno/planos",
    label: "Perfil",
    icon: User,
    matchPrefixes: [
      "/aluno/planos",
      "/aluno/estatisticas",
      "/aluno/meu-mes",
      "/aluno/conquistas",
      "/aluno/ranking",
      "/aluno/pontos",
      "/aluno/indicacao",
      "/aluno/avaliacao-fisica",
      "/aluno/treinos",
      "/aluno/carteirinha",
    ],
  },
];

/**
 * Login e "esqueci a senha" sao publicos: nao podem ficar atras do
 * RoleGuard (que redirecionaria a propria tela de login para ela mesma,
 * travando num carregamento infinito para quem ainda nao tem sessao).
 */
const PUBLIC_PATHS = ["/aluno/login", "/aluno/esqueci-senha", "/aluno/cadastro"];

export default function AlunoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (PUBLIC_PATHS.includes(pathname)) return <>{children}</>;

  return (
    <RoleGuard allow={["ALUNO"]} loginHref="/aluno/login">
      <AppShell role="Aluno" navGroups={NAV_GROUPS} bottomNavItems={BOTTOM_NAV}>
        {children}
      </AppShell>
    </RoleGuard>
  );
}
