"use client";

import { ClipboardList } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Badge, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";
import { HeartbeatLine } from "../../../components/ui/HeartbeatLine";

interface Avaliacao {
  idAssessment: string;
  date: string;
  weightKg: number;
  bodyFatPercent?: number;
  muscleMassKg?: number;
  notes?: string;
}

export default function AvaliacaoFisicaPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ avaliacoes: Avaliacao[] }>("/aluno/avaliacao-fisica"));

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Avaliação física" description="Mostra as bioimpedâncias registradas pelo profissional." />
      <HeartbeatLine className="mb-6 h-12 w-full text-destaque" />

      {loading && <SkeletonCards />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.avaliacoes.length === 0 && <EmptyState title="Nenhuma avaliação física registrada ainda." />}

      <div className="grid gap-4 sm:grid-cols-2">
        {data?.avaliacoes.map((a) => (
          <Card key={a.idAssessment}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-destaque">
                <ClipboardList className="h-5 w-5" aria-hidden />
                <h2 className="text-lg font-bold text-texto">Avaliação física</h2>
              </div>
              <Badge>{formatDateBr(a.date)}</Badge>
            </div>
            <div className="mt-4 flex flex-col">
              {[
                { label: "Peso", value: `${a.weightKg} kg` },
                { label: "Gordura corporal", value: a.bodyFatPercent != null ? `${a.bodyFatPercent}%` : "—" },
                { label: "Massa muscular", value: a.muscleMassKg ? `${a.muscleMassKg} kg` : "—" },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between border-b border-borda py-3 text-sm last:border-0 last:pb-0">
                  <span className="text-texto-suave">{label}</span>
                  <strong className="text-texto">{value}</strong>
                </div>
              ))}
            </div>
            {a.notes && <p className="mt-3 text-xs text-texto-suave">{a.notes}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
