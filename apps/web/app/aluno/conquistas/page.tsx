"use client";

import clsx from "clsx";
import { Flame } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { ErrorState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";
import { Reveal } from "../../../components/ui/Reveal";

interface Conquistas {
  marcos: Array<{ milestone: number; conquistado: boolean; data?: string }>;
  sequenciaSemanas: number;
  totalAulasPresenca: number;
}

export default function ConquistasPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Conquistas>("/aluno/conquistas"));

  if (loading) return <SkeletonCards />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const proximo = data.marcos.find((m) => !m.conquistado);
  const progresso = proximo ? Math.min(100, (data.totalAulasPresenca / proximo.milestone) * 100) : 100;

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Conquistas" description="Consistência vira conquista." />

      <Card className="tema-fixo-noite bg-gradient-to-br from-[#5b1746] to-[#191022] text-center">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Sua próxima conquista</p>
        <p className="mt-3 text-5xl font-bold text-texto">
          {data.totalAulasPresenca}
          {proximo && <span className="text-lg font-normal text-texto-suave"> / {proximo.milestone} aulas</span>}
        </p>
        <p className="mt-2 text-sm text-texto-suave">
          {proximo ? `Faltam ${proximo.milestone - data.totalAulasPresenca} aulas para o próximo selo.` : "Você conquistou todos os marcos!"}
        </p>
        <div className="mx-auto mt-4 h-1.5 max-w-sm overflow-hidden rounded-full bg-[#302638]">
          {/* Sem `motion-safe:`: a barra representa o % real de progresso, não só
              decoração — ver mesmo comentário em aluno/planos/page.tsx. */}
          <div
            className="h-full origin-left rounded-full bg-destaque animate-draw-x"
            style={{ "--draw-x-to": progresso / 100, transform: `scaleX(${progresso / 100})` } as React.CSSProperties}
          />
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-6">
        {data.marcos.map((marco, i) => (
          <Reveal key={marco.milestone} index={i} stepMs={30} className="flex flex-col items-center gap-3 rounded-card border border-borda bg-raised p-5 text-center">
            <div
              className={clsx(
                "grid h-16 w-16 rotate-45 place-items-center rounded-[22px] border",
                marco.conquistado
                  ? "border-[#e1d34b] bg-gradient-to-br from-[#8d7522] via-aviso to-[#574516] shadow-[0_0_25px_rgba(236,237,22,0.12)]"
                  : "border-borda bg-base opacity-40 grayscale",
              )}
            >
              <strong className={clsx("-rotate-45 text-lg", marco.conquistado ? "text-[#241629]" : "text-texto-suave")}>
                {marco.milestone}ª
              </strong>
            </div>
            <div>
              <p className="text-sm font-bold text-texto">{marco.milestone}ª aula</p>
              <p className="text-xs text-texto-suave">{marco.conquistado ? "Conquistado" : "Seu próximo desafio"}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <Card className="mt-6 flex items-center gap-3">
        <Flame className="h-6 w-6 text-realce" aria-hidden />
        <div>
          <h2 className="text-lg font-bold text-texto">{data.sequenciaSemanas} semanas seguidas</h2>
          <p className="text-sm text-texto-suave">Seu compromisso está fazendo a diferença.</p>
        </div>
      </Card>
    </div>
  );
}
