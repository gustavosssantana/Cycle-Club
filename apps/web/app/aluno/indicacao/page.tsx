"use client";

import { useState } from "react";
import { Copy, Users } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { StatusBadge } from "../../../components/ui/StatusBadge";

interface Indicacao {
  codigo: string;
  link: string;
}

interface IndicacaoHistorico {
  id: string;
  referredEmail: string;
  status: string;
  createdAt: string;
}

export default function IndicacaoPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Indicacao>("/aluno/indicacao"));
  const { data: historico } = useApiData(() => api.get<{ indicacoes: IndicacaoHistorico[] }>("/aluno/indicacao/historico"));
  const [copiado, setCopiado] = useState(false);

  async function copiarLink() {
    if (!data) return;
    await navigator.clipboard.writeText(data.link).catch(() => undefined);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  if (loading) return <SkeletonList linhas={3} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Indique um amigo" description="Convide alguém para sentir essa energia." />

      {copiado && (
        <div className="mb-4">
          <Alert tone="sucesso">Link copiado!</Alert>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-texto">Seu código pessoal</h2>
          <div className="rounded-control border border-dashed border-borda bg-base-elevated py-5 text-center text-2xl font-bold tracking-[0.08em] text-texto">
            {data.codigo}
          </div>
          <p className="text-sm text-texto-suave">Compartilhe com quem vai pedalar ao seu lado.</p>
          <div>
            <p className="mb-1.5 text-sm font-bold text-texto">Seu link</p>
            <Input readOnly value={data.link} />
          </div>
          <Button onClick={copiarLink}>
            <Copy className="h-4 w-4" aria-hidden /> Copiar link
          </Button>
        </Card>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-texto">Suas indicações</h2>
          {!historico || historico.indicacoes.length === 0 ? (
            <EmptyState title="Você ainda não indicou ninguém." />
          ) : (
            <div className="flex flex-col">
              {historico.indicacoes.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 border-b border-borda py-3.5 last:border-0 last:pb-0">
                  <span className="flex items-center gap-2.5 text-sm text-texto">
                    <Users className="h-4 w-4 text-texto-suave" aria-hidden />
                    {i.referredEmail}
                  </span>
                  <StatusBadge status={i.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
