"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Bell, Calendar, CreditCard, PlusCircle, RefreshCw, ShoppingBag, Sparkles, TrendingUp, UserCheck, Wallet } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { useApiData } from "../../lib/useApiData";
import { formatCents } from "../../lib/format";
import { PageHeader } from "../../components/ui/PageHeader";
import { Card } from "../../components/ui/Card";
import { Button, LinkButton } from "../../components/ui/Button";
import { MetricCard } from "../../components/ui/MetricCard";
import { Alert, ErrorState } from "../../components/ui/Feedback";
import { SkeletonStats } from "../../components/ui/Skeleton";
import { StatusBadge } from "../../components/ui/StatusBadge";
import { Reveal } from "../../components/ui/Reveal";
import { MiniAreaChart } from "../../components/ui/MiniAreaChart";
import { ExportButton } from "../../components/reports/ExportButton";
import { FundoStudio } from "../../components/ui/FundoStudio";
import { useCountUp } from "../../lib/motion";

/**
 * REDESIGN.md: "KPIs contam até o valor" — e, pedido extra C.8 do
 * Gustavo, "microvariação ao atualizar": depois da contagem inicial, se o
 * valor mudar de novo (ex.: depois de "Atualizar grade"), o cartão dá um
 * pequeno "bump" pra chamar atenção pra mudança, em vez de só trocar o
 * número sem aviso nenhum.
 */
function KpiCard({ label, countTo, format, icon, hint }: { label: string; countTo: number; format: (n: number) => string; icon: MetricCardIcon; hint?: string }) {
  const contado = useCountUp(countTo);
  const anterior = useRef(countTo);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (anterior.current !== countTo) {
      anterior.current = countTo;
      setBump((b) => b + 1);
    }
  }, [countTo]);
  return (
    <span key={bump} className="block motion-safe:animate-kpi-bump">
      <MetricCard label={label} value={format(contado)} icon={icon} hint={hint} />
    </span>
  );
}
type MetricCardIcon = Parameters<typeof MetricCard>[0]["icon"];

interface Painel {
  receitaMesCents: number;
  aulasHoje: number;
  lotacaoMediaPercent: number;
  alunosAtivos: number;
  novosAlunosMes: number;
  alertas: { aulasVazias: number; inadimplentes: number; alunosSumidos: number };
  reservasMes: number;
  recebidoHojeCents: number;
  ocupacaoHojeReservas: number;
  ocupacaoHojeCapacidade: number;
  aulasDeHoje: Array<{ nome: string; horaInicio: string; reservas: number; capacidade: number }>;
  financeiro: { recebidoMesCents: number; aReceberCents: number; inadimplenciaPercent: number; metaMesCents: number };
  receita7Dias: Array<{ dia: string; valorCents: number }>;
  transacoesRecentes: Array<{ aluno: string; produto: string; valorCents: number; status: "PAGO" | "PENDENTE" }>;
}

function BarraOcupacao({ pct }: { pct: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-raised">
      <div
        className="h-full origin-left rounded-full bg-destaque animate-draw-x"
        style={{ "--draw-x-to": pct, transform: `scaleX(${pct})` } as React.CSSProperties}
      />
    </div>
  );
}

export default function PainelGestaoPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Painel>("/gestao/painel"));
  const [sincronizando, setSincronizando] = useState(false);
  const [resultadoSync, setResultadoSync] = useState<string | null>(null);
  const [erroSync, setErroSync] = useState<string | null>(null);

  async function atualizarGrade() {
    setSincronizando(true);
    setErroSync(null);
    setResultadoSync(null);
    try {
      const r = await api.post<{ criadas: number; atualizadas: number; ignoradas: number }>("/gestao/agenda/sincronizar");
      setResultadoSync(`${r.criadas} aula(s) nova(s), ${r.atualizadas} atualizada(s)${r.ignoradas > 0 ? `, ${r.ignoradas} ignorada(s)` : ""}.`);
      reload();
    } catch (err) {
      setErroSync(err instanceof ApiError ? err.message : "Não foi possível atualizar a grade.");
    } finally {
      setSincronizando(false);
    }
  }

  if (loading) return <SkeletonStats cartoes={5} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const alertas = [
    data.alertas.aulasVazias > 0 && {
      href: "/gestao/relatorios/lotacao",
      texto: `${data.alertas.aulasVazias} aula(s) de hoje sem nenhuma reserva.`,
    },
    data.alertas.inadimplentes > 0 && {
      href: "/gestao/relatorios/pagamentos",
      texto: `${data.alertas.inadimplentes} pagamento(s) em aberto.`,
    },
    data.alertas.alunosSumidos > 0 && {
      href: "/gestao/relatorios/sumidos",
      texto: `${data.alertas.alunosSumidos} aluno(s) sumido(s) (sem aula há 15+ dias).`,
    },
  ].filter(Boolean) as Array<{ href: string; texto: string }>;

  const ocupacaoHojePercent = data.ocupacaoHojeCapacidade > 0 ? Math.round((data.ocupacaoHojeReservas / data.ocupacaoHojeCapacidade) * 100) : 0;
  const totalReceita7Dias = data.receita7Dias.reduce((s, d) => s + d.valorCents, 0);

  return (
    <div className="relative">
      <FundoStudio variante="discreta" />
      <PageHeader
        eyebrow="Cycle Club · Gestão"
        title="Painel"
        description="Seu estúdio em movimento. Tudo o que importa, agora."
        action={
          <div className="flex gap-2">
            <ExportButton path="/gestao/relatorios/financeiro/exportar" filename="financeiro.xlsx" label="Exportar relatório" />
            <LinkButton href="/gestao/eventos" size="sm">
              <PlusCircle className="h-4 w-4" aria-hidden /> Nova aula
            </LinkButton>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Reveal index={0}>
          <KpiCard label="Reservas no mês" countTo={data.reservasMes} format={String} icon={Calendar} />
        </Reveal>
        <Reveal index={1}>
          <KpiCard label="Aulas hoje" countTo={data.aulasHoje} format={String} icon={TrendingUp} />
        </Reveal>
        <Reveal index={2}>
          <KpiCard
            label="Ocupação de hoje"
            countTo={ocupacaoHojePercent}
            format={(n) => `${n}%`}
            hint={`${data.ocupacaoHojeReservas}/${data.ocupacaoHojeCapacidade}`}
            icon={UserCheck}
          />
        </Reveal>
        <Reveal index={3}>
          <KpiCard label="Recebido hoje" countTo={data.recebidoHojeCents} format={formatCents} icon={Wallet} />
        </Reveal>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Reveal index={0} as={Card}>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-texto">
            <Sparkles className="h-5 w-5 text-destaque" aria-hidden /> Ocupação das aulas de hoje
          </h2>
          {data.aulasDeHoje.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma aula hoje.</p>
          ) : (
            <div className="flex flex-col gap-3.5">
              {data.aulasDeHoje.map((a, i) => {
                const pct = a.capacidade > 0 ? a.reservas / a.capacidade : 0;
                return (
                  <Reveal key={`${a.nome}-${a.horaInicio}`} index={i} stepMs={30}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-texto">
                        {a.horaInicio} · {a.nome}
                      </span>
                      <span className="shrink-0 text-xs text-texto-suave">
                        {a.reservas}/{a.capacidade}
                      </span>
                    </div>
                    <div className="mt-1">
                      <BarraOcupacao pct={pct} />
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}
        </Reveal>

        <Reveal index={1} as={Card}>
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-texto">
            <CreditCard className="h-5 w-5 text-destaque" aria-hidden /> Financeiro
          </h2>
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-borda py-3 first:pt-0">
              <span className="text-sm text-texto-suave">Recebido no mês</span>
              <strong className="text-texto">{formatCents(data.financeiro.recebidoMesCents)}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-borda py-3">
              <span className="text-sm text-texto-suave">A receber</span>
              <strong className="text-texto">{formatCents(data.financeiro.aReceberCents)}</strong>
            </div>
            <div className="flex items-center justify-between border-b border-borda py-3">
              <span className="text-sm text-texto-suave">Inadimplência</span>
              <strong className={data.financeiro.inadimplenciaPercent > 10 ? "text-perigo" : "text-texto"}>
                {data.financeiro.inadimplenciaPercent}%
              </strong>
            </div>
            {/* REDESIGN-3.md item 6: "equilibre a altura" do cartão —
                meta do mês com barrinha de progresso, em vez de deixar o
                cartão com espaço vazio embaixo das 3 linhas de número. */}
            <div className="pt-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-texto-suave">Meta do mês</span>
                <span className="text-texto-suave">
                  {formatCents(data.financeiro.recebidoMesCents)} / {formatCents(data.financeiro.metaMesCents)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-raised">
                {(() => {
                  const pct = data.financeiro.metaMesCents > 0 ? Math.min(1, data.financeiro.recebidoMesCents / data.financeiro.metaMesCents) : 0;
                  return (
                    <div
                      className="h-full origin-left rounded-full bg-gradient-to-r from-aviso to-destaque animate-draw-x"
                      style={{ "--draw-x-to": pct, transform: `scaleX(${pct})` } as React.CSSProperties}
                    />
                  );
                })()}
              </div>
            </div>
          </div>
        </Reveal>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Reveal index={0} as={Card}>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-texto">
              <TrendingUp className="h-5 w-5 text-destaque" aria-hidden /> Receita · últimos 7 dias
            </h2>
            <span className="text-sm font-bold text-destaque-texto">{formatCents(totalReceita7Dias)}</span>
          </div>
          <MiniAreaChart pontos={data.receita7Dias.map((d) => ({ label: d.dia, valor: d.valorCents / 100 }))} />
        </Reveal>

        <Reveal index={1} as={Card}>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
            <ShoppingBag className="h-5 w-5 text-destaque" aria-hidden /> Transações recentes
          </h2>
          {data.transacoesRecentes.length === 0 ? (
            <p className="text-sm text-texto-suave">Nenhuma venda ainda.</p>
          ) : (
            <div className="flex flex-col">
              {data.transacoesRecentes.map((t, i) => (
                <Reveal
                  key={i}
                  index={i}
                  stepMs={30}
                  className="flex items-center justify-between gap-3 border-b border-borda py-3 text-sm first:pt-0 last:border-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-texto">{t.aluno}</p>
                    <p className="truncate text-xs text-texto-suave">{t.produto}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="text-texto">{formatCents(t.valorCents)}</span>
                    <StatusBadge status={t.status === "PAGO" ? "Pago" : "Pendente"} tone={t.status === "PAGO" ? "sucesso" : "aviso"} />
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </Reveal>
      </div>

      <Card className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-texto">
            <Calendar className="h-5 w-5 text-destaque" aria-hidden /> Grade de aulas
          </h2>
          <p className="mt-1 text-sm text-texto-suave">
            A grade vem do EVO e é copiada 1x por dia, de madrugada. Atualizou algo no EVO agora? Traga pro site na hora.
          </p>
          {resultadoSync && (
            <div className="mt-2">
              <Alert tone="sucesso">{resultadoSync}</Alert>
            </div>
          )}
          {erroSync && (
            <div className="mt-2">
              <Alert tone="perigo">{erroSync}</Alert>
            </div>
          )}
        </div>
        <Button variant="secondary" loading={sincronizando} onClick={atualizarGrade} className="shrink-0">
          <RefreshCw className="h-4 w-4" aria-hidden /> Atualizar grade
        </Button>
      </Card>

      <Card className="mt-5">
        <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-texto">
          <Bell className="h-5 w-5 text-destaque" aria-hidden /> Precisam da sua atenção
        </h2>
        <div className="flex flex-col">
          {alertas.length === 0 ? (
            <Alert tone="sucesso">Tudo em ordem por aqui!</Alert>
          ) : (
            alertas.map((alerta) => (
              <Link
                key={alerta.href}
                href={alerta.href}
                className="flex items-center gap-3 border-b border-borda py-4 first:pt-0 last:border-0 last:pb-0 hover:text-destaque"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-realce" aria-hidden />
                <p className="text-sm text-texto">{alerta.texto}</p>
              </Link>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
