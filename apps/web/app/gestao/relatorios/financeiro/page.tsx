"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { CreditCard, RefreshCw, ShoppingBag, Ticket, Wallet } from "lucide-react";
import { api, ApiError } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { formatCents } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
import { Button } from "../../../../components/ui/Button";
import { MetricCard } from "../../../../components/ui/MetricCard";
// MELHORIAS.md Fase 2: recharts só entra no bundle de quem abre esta tela.
const Chart = dynamic(() => import("../../../../components/ui/Chart").then((m) => m.Chart), {
  ssr: false,
  loading: () => <div className="h-60 w-full animate-pulse rounded-card bg-raised" />,
});
import { Alert, ErrorState } from "../../../../components/ui/Feedback";
import { SkeletonStats } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";
import { Reveal } from "../../../../components/ui/Reveal";
import { useCountUp } from "../../../../lib/motion";

/** Mesmo padrão do `KpiCard` de gestao/page.tsx: hook próprio num componente
 * à parte, porque esta página retorna cedo (loading/erro) antes do JSX final. */
function MetricCardContada({ label, countTo, format, icon }: { label: string; countTo: number; format: (n: number) => string; icon: Parameters<typeof MetricCard>[0]["icon"] }) {
  const contado = useCountUp(countTo);
  return <MetricCard label={label} value={format(contado)} icon={icon} />;
}

interface Financeiro {
  receitaPeriodoCents: number;
  receitaPorMes: Array<{ mes: string; receitaCents: number }>;
  porMetodoPagamento: Array<{ metodo: string; totalCents: number; quantidade: number }>;
  porTipoProduto: Array<{ tipo: string; totalCents: number; quantidade: number }>;
}

export default function RelatorioFinanceiroPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(() => api.get<Financeiro>(`/gestao/relatorios/financeiro?${query}`), [query]);
  const [sincronizando, setSincronizando] = useState(false);
  const [mensagemSync, setMensagemSync] = useState<string | null>(null);
  const [erroSync, setErroSync] = useState<string | null>(null);

  const totalMetodo = data?.porMetodoPagamento.reduce((s, m) => s + m.totalCents, 0) ?? 0;
  const pixPercent =
    totalMetodo > 0 ? Math.round(((data?.porMetodoPagamento.find((m) => m.metodo === "PIX")?.totalCents ?? 0) / totalMetodo) * 100) : 0;

  async function sincronizarFinanceiro() {
    setSincronizando(true);
    setErroSync(null);
    setMensagemSync(null);
    try {
      const r = await api.post<{ criadas: number; ignoradas: number }>("/gestao/financeiro/sincronizar");
      setMensagemSync(`${r.criadas} venda(s) de balcão trazida(s) do EVO${r.ignoradas > 0 ? ` (${r.ignoradas} ignorada(s))` : ""}.`);
      reload();
    } catch (err) {
      setErroSync(err instanceof ApiError ? err.message : "Não foi possível sincronizar.");
    } finally {
      setSincronizando(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Financeiro"
        description="Receita, vendas e meios de pagamento da sua unidade (site + balcão)."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" loading={sincronizando} onClick={sincronizarFinanceiro}>
              <RefreshCw className="h-4 w-4" aria-hidden /> Sincronizar financeiro agora
            </Button>
            <ExportButton path={`/gestao/relatorios/financeiro/exportar?${query}`} filename="financeiro.xlsx" />
          </div>
        }
      />
      {mensagemSync && (
        <div className="mb-4">
          <Alert tone="sucesso">{mensagemSync}</Alert>
        </div>
      )}
      {erroSync && (
        <div className="mb-4">
          <Alert tone="perigo">{erroSync}</Alert>
        </div>
      )}

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonStats />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Reveal index={0}>
              <MetricCardContada label="Receita no período" countTo={data.receitaPeriodoCents} format={formatCents} icon={Wallet} />
            </Reveal>
            <Reveal index={1}>
              <MetricCardContada
                label="Vendas"
                countTo={data.porTipoProduto.reduce((s, t) => s + t.quantidade, 0)}
                format={String}
                icon={ShoppingBag}
              />
            </Reveal>
            <Reveal index={2}>
              <MetricCardContada label="Receita via Pix" countTo={pixPercent} format={(n) => `${n}%`} icon={CreditCard} />
            </Reveal>
            <Reveal index={3}>
              <MetricCardContada label="Receita via cartão" countTo={100 - pixPercent} format={(n) => `${n}%`} icon={Ticket} />
            </Reveal>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            <Reveal index={0} as={Card}>
              <h2 className="mb-4 text-lg font-bold text-texto">Receita por mês</h2>
              <Chart data={data.receitaPorMes.map((m) => ({ label: m.mes.slice(5), value: m.receitaCents / 100 }))} type="line" valueFormatter={(v) => formatCents(v * 100)} />
            </Reveal>

            <Reveal index={1} as={Card}>
              <h2 className="mb-4 text-lg font-bold text-texto">Forma de pagamento</h2>
              <div
                className="mx-auto grid h-44 w-44 place-items-center rounded-full"
                style={{ background: `conic-gradient(#EC0A67 0 ${pixPercent}%, #8a62bd ${pixPercent}% 100%)` }}
              >
                <div className="grid h-32 w-32 place-items-center rounded-full bg-raised text-2xl font-bold text-texto">{pixPercent}%</div>
              </div>
              <div className="mt-5 flex flex-col gap-2">
                {data.porMetodoPagamento.map((m, i) => (
                  <Reveal key={m.metodo} index={i} stepMs={30} className="flex justify-between border-b border-borda py-2 text-sm last:border-0">
                    <span className={m.metodo === "PIX" ? "font-bold text-destaque-texto" : "font-bold text-texto"}>{m.metodo === "PIX" ? "Pix" : "Cartão"}</span>
                    <span className="text-texto-suave">
                      {formatCents(m.totalCents)} ({m.quantidade})
                    </span>
                  </Reveal>
                ))}
              </div>
            </Reveal>
          </div>

          <div className="mt-5">
            <Card>
              <h2 className="mb-3 text-lg font-bold text-texto">Planos e pacotes vendidos</h2>
              <div className="flex flex-col">
                {data.porTipoProduto.map((t, i) => (
                  <Reveal key={t.tipo} index={i} stepMs={30} className="flex justify-between border-b border-borda py-3 text-sm last:border-0 last:pb-0">
                    <span className="text-texto">{t.tipo}</span>
                    <span className="text-texto-suave">
                      {formatCents(t.totalCents)} ({t.quantidade})
                    </span>
                  </Reveal>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
