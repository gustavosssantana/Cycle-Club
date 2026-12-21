"use client";

import { Fragment, useMemo, useState } from "react";
import { api } from "../../../../lib/api";
import { useApiData } from "../../../../lib/useApiData";
import { MODALIDADE_LABEL } from "../../../../lib/format";
import { PageHeader } from "../../../../components/ui/PageHeader";
import { Card } from "../../../../components/ui/Card";
import { MetricCard } from "../../../../components/ui/MetricCard";
import { ErrorState, EmptyState } from "../../../../components/ui/Feedback";
import { SkeletonTable } from "../../../../components/ui/Skeleton";
import { PeriodFilter, periodoToQuery, type Periodo } from "../../../../components/reports/PeriodFilter";
import { ExportButton } from "../../../../components/reports/ExportButton";
import { TrendingUp } from "lucide-react";
import { Reveal } from "../../../../components/ui/Reveal";

/** REDESIGN.md: "barras de ocupação crescem". Sem `motion-safe:` de propósito
 * (mesmo motivo do `BarraCreditos` em aluno/planos/page.tsx): a barra é o
 * próprio dado (%), não só decoração. */
function BarraOcupacao({ percent }: { percent: number }) {
  const pct = percent / 100;
  return (
    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-raised">
      <div className="h-full origin-left rounded-full bg-destaque animate-draw-x" style={{ "--draw-x-to": pct, transform: `scaleX(${pct})` } as React.CSSProperties} />
    </div>
  );
}

interface Lotacao {
  porHorarioEDia: Array<{ diaSemana: string; hora: string; ocupacaoPercent: number; aulas: number }>;
  porModalidade: Array<{ modalidade: string; ocupacaoPercent: number; aulas: number }>;
  porProfessor: Array<{ professor: string; ocupacaoPercent: number; aulas: number }>;
}

type PontoHeatmap = Lotacao["porHorarioEDia"][number];

const ORDEM_DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

function corCalor(percent: number): string {
  const hue = percent >= 88 ? 46 : 328 - Math.min(28, percent * 0.28);
  const sat = Math.round(percent * 0.9);
  const light = 18 + percent * 0.22;
  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

export default function RelatorioLotacaoPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: "", ate: "" });
  const query = periodoToQuery(periodo);
  const { data, loading, error, reload } = useApiData(() => api.get<Lotacao>(`/gestao/relatorios/lotacao?${query}`), [query]);

  const { horarios, dias, grade } = useMemo(() => {
    const pontos = data?.porHorarioEDia ?? [];
    const horariosSet = Array.from(new Set(pontos.map((p) => p.hora))).sort();
    const diasPresentes = Array.from(new Set(pontos.map((p) => p.diaSemana)));
    const diasOrdenados = ORDEM_DIAS.filter((d) => diasPresentes.includes(d)).concat(diasPresentes.filter((d) => !ORDEM_DIAS.includes(d)));
    const mapa = new Map(pontos.map((p) => [`${p.hora}|${p.diaSemana}`, p]));
    return { horarios: horariosSet, dias: diasOrdenados, grade: mapa };
  }, [data]);

  const mediaGeral = data?.porHorarioEDia.length
    ? Math.round(data.porHorarioEDia.reduce((s, p) => s + p.ocupacaoPercent, 0) / data.porHorarioEDia.length)
    : 0;
  const maior = data?.porHorarioEDia.reduce<PontoHeatmap | undefined>(
    (a, b) => (b.ocupacaoPercent > (a?.ocupacaoPercent ?? -1) ? b : a),
    undefined,
  );

  return (
    <div>
      <PageHeader
        eyebrow="Gestão"
        title="Relatório de lotação"
        description="Encontre os melhores horários e as oportunidades."
        action={<ExportButton path={`/gestao/relatorios/lotacao/exportar?${query}`} filename="lotacao.xlsx" />}
      />

      <PeriodFilter periodo={periodo} onChange={setPeriodo} />

      {loading && <SkeletonTable linhas={6} colunas={5} />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.porHorarioEDia.length === 0 && <EmptyState title="Sem dados nesse período." />}

      {data && data.porHorarioEDia.length > 0 && (
        <>
          <Card className="mb-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-texto">Ocupação por dia e horário</h2>
              <span className="text-sm font-bold text-destaque-texto">Média de {mediaGeral}%</span>
            </div>
            <div className="overflow-x-auto">
              <div
                className="grid min-w-[600px] items-center gap-2"
                style={{ gridTemplateColumns: `64px repeat(${dias.length}, minmax(0,1fr))` }}
              >
                <div />
                {dias.map((d) => (
                  <div key={d} className="text-center text-xs text-texto-suave">
                    {d.slice(0, 3)}
                  </div>
                ))}
                {horarios.map((hora) => (
                  <Fragment key={hora}>
                    <div className="text-center text-xs text-texto-suave">{hora}</div>
                    {dias.map((dia) => {
                      const ponto = grade.get(`${hora}|${dia}`);
                      return (
                        <div
                          key={`${hora}-${dia}`}
                          className="rounded-[7px] py-2.5 text-center text-sm font-bold text-white"
                          style={{ background: ponto ? corCalor(ponto.ocupacaoPercent) : "#1c1529" }}
                          title={ponto ? `${dia} ${hora}: ${ponto.ocupacaoPercent}%` : undefined}
                        >
                          {ponto ? `${ponto.ocupacaoPercent}%` : "—"}
                        </div>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
            <div className="mt-6 flex items-center gap-3 text-xs text-texto-suave">
              <span>Menor ocupação</span>
              <span
                className="h-2.5 w-40 rounded-full"
                style={{ background: "linear-gradient(90deg, #281434, #6b1f54, #EC0A67, #ECED16)" }}
              />
              <span>Maior ocupação</span>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-3">
            <Reveal index={0}>
              <MetricCard label="Maior ocupação" value={maior ? `${maior.ocupacaoPercent}%` : "—"} hint={maior ? `${maior.diaSemana} • ${maior.hora}` : undefined} icon={TrendingUp} />
            </Reveal>
            <Reveal index={1}>
              <MetricCard
                label="Menor ocupação"
                value={String(Math.min(...data.porHorarioEDia.map((p) => p.ocupacaoPercent)))  + "%"}
                icon={TrendingUp}
              />
            </Reveal>
            <Reveal index={2}>
              <MetricCard label="Período de análise" value={periodo.de ? "Personalizado" : "Últimos 30 dias"} icon={TrendingUp} />
            </Reveal>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Reveal index={0} as={Card}>
              <h2 className="mb-3 text-lg font-bold text-texto">Por modalidade</h2>
              <div className="flex flex-col">
                {data.porModalidade.map((m, i) => (
                  <Reveal key={m.modalidade} index={i} stepMs={30} className="border-b border-borda py-2.5 text-sm last:border-0 last:pb-0">
                    <div className="flex justify-between">
                      <span className="text-texto">{MODALIDADE_LABEL[m.modalidade] ?? m.modalidade}</span>
                      <span className="text-texto-suave">
                        {m.ocupacaoPercent}% ({m.aulas} aulas)
                      </span>
                    </div>
                    <BarraOcupacao percent={m.ocupacaoPercent} />
                  </Reveal>
                ))}
              </div>
            </Reveal>
            <Reveal index={1} as={Card}>
              <h2 className="mb-3 text-lg font-bold text-texto">Por professor</h2>
              <div className="flex flex-col">
                {data.porProfessor.map((p, i) => (
                  <Reveal key={p.professor} index={i} stepMs={30} className="border-b border-borda py-2.5 text-sm last:border-0 last:pb-0">
                    <div className="flex justify-between">
                      <span className="text-texto">{p.professor}</span>
                      <span className="text-texto-suave">
                        {p.ocupacaoPercent}% ({p.aulas} aulas)
                      </span>
                    </div>
                    <BarraOcupacao percent={p.ocupacaoPercent} />
                  </Reveal>
                ))}
              </div>
            </Reveal>
          </div>
        </>
      )}
    </div>
  );
}
