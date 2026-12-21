"use client";

import { useState } from "react";
import {
  Award,
  BarChart3,
  Bike,
  Clock,
  Gift,
  HeartPulse,
  History,
  ShieldCheck,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateBr } from "../../../lib/format";
import { useCountUp } from "../../../lib/motion";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Field, Input, Textarea } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";
import { Modal } from "../../../components/ui/Modal";
import { useToast } from "../../../components/ui/Toast";
import { Reveal } from "../../../components/ui/Reveal";

interface Plano {
  id: string;
  produto: string;
  tipo: string;
  inicio: string;
  fim: string;
  creditosRestantes: number | null;
  creditosTotais: number | null;
  ativo: boolean;
}

/** REDESIGN.md: "TOTAL DISPONÍVEL 9 AULAS" — soma só os pacotes com crédito finito e ativos (plano ilimitado não entra numa soma). */
function TotalDisponivel({ planos }: { planos: Plano[] }) {
  const total = planos.filter((p) => p.ativo && p.creditosRestantes !== null).reduce((soma, p) => soma + (p.creditosRestantes ?? 0), 0);
  const temIlimitado = planos.some((p) => p.ativo && p.creditosRestantes === null);
  const contado = useCountUp(total);

  if (total === 0 && !temIlimitado) return null;

  return (
    <Card className="tema-fixo-noite mb-5 flex items-center gap-3 border-destaque/40 bg-gradient-to-br from-[#2a0f2e] to-[#13101a]">
      <Bike className="h-9 w-9 shrink-0 text-realce" aria-hidden />
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-texto-suave">Total disponível</p>
        <p className="font-display text-3xl text-realce">
          {temIlimitado && total === 0 ? "Ilimitado" : `${contado} aula${contado === 1 ? "" : "s"}`}
        </p>
      </div>
    </Card>
  );
}

/** Barra de progresso "X de Y aulas" — `transform:scaleX` (não `width`), enche ao abrir a tela. */
function BarraCreditos({ restantes, total }: { restantes: number; total: number }) {
  const pct = total > 0 ? Math.min(1, restantes / total) : 0;
  return (
    <div className="mt-3">
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-raised">
        {/* Sem `motion-safe:` de propósito: a barra representa um dado real
            (o %), não só decoração — com `prefers-reduced-motion`, a regra
            global (app/globals.css) já deixa a animação quase instantânea
            (0.01ms), então o valor final continua correto mesmo sem o
            efeito de "encher". `motion-safe:` removeria a classe inteira e
            a barra ficaria sempre cheia (100%) nesse caso, errado. */}
        <div
          className="h-full origin-left rounded-full bg-destaque animate-draw-x"
          style={{ "--draw-x-to": pct, transform: `scaleX(${pct})`, animationDuration: "700ms" } as React.CSSProperties}
        />
      </div>
      <p className="mt-1.5 text-xs text-texto-suave">
        {restantes} de {total} aula{total === 1 ? "" : "s"}
      </p>
    </div>
  );
}

const EVOLUCAO_LINKS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/aluno/historico", label: "Histórico", icon: Clock },
  { href: "/aluno/estatisticas", label: "Estatísticas", icon: BarChart3 },
  { href: "/aluno/conquistas", label: "Conquistas", icon: Award },
  { href: "/aluno/ranking", label: "Ranking do mês", icon: Trophy },
  { href: "/aluno/pontos", label: "Pontos", icon: Star },
  { href: "/aluno/indicacao", label: "Indique um amigo", icon: Gift },
  { href: "/aluno/avaliacao-fisica", label: "Avaliação física", icon: HeartPulse },
  { href: "/aluno/treinos", label: "Treinos", icon: BarChart3 },
  { href: "/aluno/seguranca", label: "Segurança", icon: ShieldCheck },
];

interface HistoricoCreditoItem {
  data: string;
  quantidade: number;
  descricao: string;
}

/** REDESIGN-2.md item 6: "histórico de créditos" (-1/+10), referência 08. */
function HistoricoCreditos() {
  const { data, loading, error } = useApiData(() => api.get<{ historico: HistoricoCreditoItem[] }>("/aluno/planos/historico-creditos"));
  if (loading || error || !data || data.historico.length === 0) return null;

  return (
    <Card className="mb-5">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-texto">
        <History className="h-5 w-5 text-destaque" aria-hidden /> Histórico de créditos
      </h2>
      <div className="flex flex-col">
        {data.historico.map((h, i) => (
          <div key={i} className="flex items-center justify-between gap-3 border-b border-borda py-2.5 text-sm last:border-0 last:pb-0">
            <span className="text-texto-suave">{h.descricao}</span>
            <div className="flex shrink-0 items-center gap-3">
              <span className={h.quantidade > 0 ? "font-bold text-sucesso" : "font-bold text-perigo"}>
                {h.quantidade > 0 ? `+${h.quantidade}` : h.quantidade} aula{Math.abs(h.quantidade) === 1 ? "" : "s"}
              </span>
              <span className="text-xs text-texto-suave">{formatDateBr(h.data.slice(0, 10))}</span>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export default function PlanosPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ planos: Plano[] }>("/aluno/planos"));
  const toast = useToast();
  const [suspenderPlano, setSuspenderPlano] = useState<Plano | null>(null);

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Meus planos" description="Todos os seus créditos, no mesmo lugar." />

      {loading && <SkeletonCards />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.planos.length === 0 && <EmptyState title="Você ainda não tem nenhum plano." description="Visite a loja para comprar." />}

      {data && data.planos.length > 0 && <TotalDisponivel planos={data.planos} />}

      <div className="grid gap-4 sm:grid-cols-2">
        {data?.planos.map((plano, i) => {
          const diasAteVencer = Math.ceil((new Date(plano.fim).getTime() - Date.now()) / 86_400_000);
          const semCreditos = plano.creditosRestantes === 0;
          const avisoVencendo = plano.ativo && ((plano.creditosRestantes != null && plano.creditosRestantes <= 1) || diasAteVencer <= 5);
          return (
            <Reveal key={plano.id} index={i} as={Card} className={plano.ativo ? "border-destaque" : undefined}>
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-destaque-texto">
                  {plano.tipo === "PLANO_MENSAL" ? "Plano mensal" : "Pacote avulso"}
                </span>
                <StatusBadge status={plano.ativo ? "Ativo" : "Expirado"} />
              </div>
              <h2 className="mt-2.5 text-xl font-bold text-texto">{plano.produto}</h2>
              {plano.creditosRestantes === null ? (
                <p className="mt-2 text-2xl font-bold text-texto">Ilimitado</p>
              ) : plano.creditosTotais ? (
                <BarraCreditos restantes={plano.creditosRestantes} total={plano.creditosTotais} />
              ) : (
                <p className="mt-2 text-2xl font-bold text-texto">
                  {plano.creditosRestantes}
                  <small className="ml-1 text-sm font-normal text-texto-suave">crédito(s) restante(s)</small>
                </p>
              )}
              <p className="mt-2 text-xs text-texto-suave">
                Válido de {formatDateBr(plano.inicio)} até {formatDateBr(plano.fim)}
              </p>
              {avisoVencendo && (
                <div className="mt-3">
                  <Alert tone={semCreditos ? "perigo" : "aviso"}>
                    {semCreditos
                      ? "Sem créditos — compre mais pra continuar reservando."
                      : plano.creditosRestantes === 1
                        ? "Último crédito — aproveite antes de acabar."
                        : `Vence em ${Math.max(0, diasAteVencer)} dia${diasAteVencer === 1 ? "" : "s"}.`}
                  </Alert>
                </div>
              )}
              {plano.ativo && (
                <Button variant="secondary" className="mt-5 w-full" onClick={() => setSuspenderPlano(plano)}>
                  Pedir suspensão
                </Button>
              )}
            </Reveal>
          );
        })}
      </div>

      <HistoricoCreditos />

      <div className="mt-8">
        <h2 className="mb-4 text-lg font-bold text-texto">Minha conta e evolução</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {EVOLUCAO_LINKS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-touch items-center gap-3 rounded-control border border-borda bg-base-elevated p-4 text-sm text-texto hover:border-destaque/60"
            >
              <Icon className="h-4 w-4 shrink-0 text-destaque" aria-hidden />
              {label}
            </Link>
          ))}
        </div>
      </div>

      <ModalSuspensao
        plano={suspenderPlano}
        onClose={() => setSuspenderPlano(null)}
        onSuccess={() => {
          toast.show("Pedido de suspensão enviado.", "sucesso");
          setSuspenderPlano(null);
        }}
      />
    </div>
  );
}

function ModalSuspensao({ plano, onClose, onSuccess }: { plano: Plano | null; onClose: () => void; onSuccess: () => void }) {
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!plano) return;
    setErro(null);
    setLoading(true);
    try {
      await api.post(`/aluno/planos/${plano.id}/suspensao`, { dataInicio, dataFim, motivo });
      onSuccess();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível enviar o pedido.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={Boolean(plano)} title={`Suspender ${plano?.produto ?? ""}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        {erro && <Alert tone="perigo">{erro}</Alert>}
        <Field label="Data de início">
          <Input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} required />
        </Field>
        <Field label="Data de fim">
          <Input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} required />
        </Field>
        <Field label="Motivo">
          <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} required />
        </Field>
        <Button type="submit" loading={loading}>
          Enviar pedido
        </Button>
      </form>
    </Modal>
  );
}
