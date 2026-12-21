"use client";

import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatDateBr } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Badge, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";

interface Exercicio {
  name: string;
  sets: number;
  reps: string;
  load?: string;
}

interface Treino {
  idWorkout: string;
  name: string;
  validUntil: string;
  exercises: Exercicio[];
}

export default function TreinosPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ treinos: Treino[] }>("/aluno/treinos"));

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Treinos" description="O seu treino do Gym, vindo do EVO." />

      {loading && <SkeletonCards />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && data?.treinos.length === 0 && <EmptyState title="Nenhum treino cadastrado ainda." />}

      <div className="grid gap-4 sm:grid-cols-2">
        {data?.treinos.map((treino) => (
          <Card key={treino.idWorkout}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-texto">{treino.name}</h2>
              <Badge>válido até {formatDateBr(treino.validUntil)}</Badge>
            </div>
            <div className="mt-4 flex flex-col">
              {treino.exercises.map((ex, i) => (
                <div key={i} className="flex items-center gap-3 border-b border-borda py-3 last:border-0 last:pb-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-xs font-bold text-texto-suave">
                    {i + 1}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-texto">{ex.name}</p>
                    <p className="text-xs text-texto-suave">
                      {ex.sets} séries de {ex.reps}
                      {ex.load ? ` • ${ex.load}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
