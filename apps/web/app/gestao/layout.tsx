"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bike,
  CalendarCheck,
  Clock,
  Code2,
  CreditCard,
  Filter,
  Home,
  Mail,
  MonitorPlay,
  Package,
  Rocket,
  Settings,
  Star,
  Ticket,
  TrendingUp,
  UserMinus,
  UserX,
  Users,
  Wallet,
} from "lucide-react";
import { RoleGuard } from "../../components/layout/RoleGuard";
import { AppShell, type SidebarNavGroup } from "../../components/layout/AppShell";
import { useSession } from "../../lib/session-context";

const VISAO_GERAL: SidebarNavGroup = {
  label: "Visão geral",
  items: [
    { href: "/gestao", label: "Painel", icon: Home },
    { href: "/gestao/relatorios/lotacao", label: "Relatório de lotação", icon: TrendingUp },
    { href: "/gestao/relatorios/sala", label: "Mapa de uso da sala", icon: Bike },
    { href: "/gestao/telao", label: "Modo Telão", icon: MonitorPlay },
  ],
};

const NEGOCIO: SidebarNavGroup = {
  label: "Negócio",
  items: [
    { href: "/gestao/relatorios/financeiro", label: "Financeiro", icon: Wallet },
    { href: "/gestao/relatorios/pagamentos", label: "Pagamentos e inadimplentes", icon: CreditCard },
    { href: "/gestao/relatorios/previsao", label: "Previsão de receita", icon: TrendingUp },
    { href: "/gestao/relatorios/nao-renovados", label: "Quem não renovou", icon: UserX },
    { href: "/gestao/relatorios/sumidos", label: "Alunos sumidos", icon: UserMinus },
    { href: "/gestao/relatorios/funil", label: "Funil da aula experimental", icon: Filter },
    { href: "/gestao/relatorios/professores", label: "Desempenho dos professores", icon: Star },
    { href: "/gestao/relatorios/modalidades", label: "Comparativo de modalidades", icon: TrendingUp },
  ],
};

const OPERACAO: SidebarNavGroup = {
  label: "Operação",
  items: [
    { href: "/gestao/bikes", label: "Bikes", icon: Bike },
    { href: "/gestao/pacotes", label: "Pacotes e planos", icon: Package },
    { href: "/gestao/pre-venda", label: "Fases de preço e pré-venda", icon: Rocket },
    { href: "/gestao/cupons", label: "Cupons", icon: Ticket },
    { href: "/gestao/eventos", label: "Eventos especiais", icon: Star },
    { href: "/gestao/aprovacoes", label: "Aprovações", icon: CalendarCheck },
    { href: "/gestao/email", label: "Disparo de e-mails", icon: Mail },
  ],
};

const ADMINISTRACAO: SidebarNavGroup = {
  label: "Administração",
  items: [
    { href: "/gestao/configuracoes", label: "Configurações", icon: Settings },
    { href: "/gestao/equipe", label: "Equipe", icon: Users },
    { href: "/gestao/auditoria", label: "Histórico de alterações", icon: Clock },
    { href: "/gestao/dev", label: "Dev", icon: Code2 },
  ],
};

/** Login e publico: nao pode ficar atras do RoleGuard (ver aluno/layout.tsx). */
const PUBLIC_PATHS = ["/gestao/login"];

/**
 * REDESIGN-4.md item 5(d): "Modo Telão" é protegido (RoleGuard normal), mas
 * roda em tela cheia — sem sidebar/header do `AppShell`, pensado pra ficar
 * numa TV/monitor da recepção, não num navegador de trabalho.
 */
const FULLSCREEN_PATHS = ["/gestao/telao"];

/**
 * So ADMIN acessa (ver OPERACAO/ADMINISTRACAO acima) — FINANCEIRO so ve
 * painel + relatorios (CLAUDE.md: "financeiro ve so a parte financeira e
 * os relatorios"). O RoleGuard por si so deixa FINANCEIRO entrar em
 * qualquer /gestao/*, porque a API aceita os dois papeis nessa area; sem
 * esta checagem, digitar a URL direto (ex.: /gestao/equipe) escapava do
 * menu lateral (que ja escondia o link certo) e mostrava a tela inteira,
 * mesmo com a API corretamente recusando os dados com 403.
 */
const ADMIN_ONLY_PATHS = [
  ...OPERACAO.items.map((i) => i.href),
  ...ADMINISTRACAO.items.map((i) => i.href),
];

export default function GestaoLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (PUBLIC_PATHS.includes(pathname)) return <>{children}</>;

  if (FULLSCREEN_PATHS.includes(pathname)) {
    return (
      <RoleGuard allow={["ADMIN", "FINANCEIRO"]} loginHref="/gestao/login">
        {children}
      </RoleGuard>
    );
  }

  return (
    <RoleGuard allow={["ADMIN", "FINANCEIRO"]} loginHref="/gestao/login">
      <GestaoShell>{children}</GestaoShell>
    </RoleGuard>
  );
}

function GestaoShell({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const navGroups = user?.role === "ADMIN" ? [VISAO_GERAL, NEGOCIO, OPERACAO, ADMINISTRACAO] : [VISAO_GERAL, NEGOCIO];
  const bloqueado = user?.role === "FINANCEIRO" && ADMIN_ONLY_PATHS.includes(pathname);

  useEffect(() => {
    if (bloqueado) router.replace("/gestao");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloqueado]);

  return (
    <AppShell role="Gestão" navGroups={navGroups}>
      {bloqueado ? null : children}
    </AppShell>
  );
}
