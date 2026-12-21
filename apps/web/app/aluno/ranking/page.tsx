"use client";

import { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { api } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Avatar } from "../../../components/ui/Avatar";
import { Switch } from "../../../components/ui/Switch";
import { Alert, ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonList } from "../../../components/ui/Skeleton";
import { Reveal } from "../../../components/ui/Reveal";

interface RankingItem {
  memberId: string;
  nome: string;
  aulas: number;
}

const PODIO_ORDEM = [1, 0, 2];

export default function RankingPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ ranking: RankingItem[]; apareco: boolean }>("/aluno/ranking"));
  const [aparecer, setAparecer] = useState<boolean | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (data) setAparecer(data.apareco);
  }, [data]);

  async function alternarPreferencia(valor: boolean) {
    setSalvando(true);
    try {
      await api.put("/aluno/ranking/preferencia", { aparecer: valor });
      setAparecer(valor);
    } finally {
      setSalvando(false);
    }
  }

  const podio = data?.ranking.slice(0, 3) ?? [];
  const resto = data?.ranking.slice(3) ?? [];

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Ranking do mês" description="Energia que inspira." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-5 text-lg font-bold text-texto">Quem está no ritmo</h2>

          {loading && <SkeletonList linhas={5} />}
          {error && <ErrorState message={error} onRetry={reload} />}
          {!loading && !error && data?.ranking.length === 0 && (
            <EmptyState title="Ninguém no ranking ainda" description="Os alunos que optaram por aparecer vão aparecer aqui." />
          )}

          {podio.length > 0 && (
            <div className="flex items-end justify-center gap-4 pb-0 pt-2">
              {PODIO_ORDEM.filter((i) => podio[i]).map((i) => {
                const item = podio[i];
                const posicao = i + 1;
                return (
                  <Reveal key={item.memberId} index={posicao - 1} className="w-1/3 text-center">
                    {posicao === 1 && <Crown className="mx-auto mb-1 h-5 w-5 text-realce" aria-hidden />}
                    <Avatar name={item.nome} />
                    <p className="mt-2 text-sm font-bold text-texto">{item.nome.split(" ")[0]}</p>
                    <p className="text-xs text-texto-suave">{item.aulas} aula(s)</p>
                    <div
                      className={
                        "mt-3.5 rounded-t-control bg-raised py-4" +
                        (posicao === 1 ? " tema-fixo-noite bg-gradient-to-b from-[#591d48] to-raised pt-11" : "")
                      }
                    >
                      <strong className="text-lg text-texto">{posicao}º</strong>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          )}

          {resto.length > 0 && (
            <ol className="mt-5 flex flex-col gap-2 border-t border-borda pt-4">
              {resto.map((item, index) => (
                <Reveal key={item.memberId} as="li" index={index} stepMs={30} className="flex items-center justify-between border-b border-borda pb-2 text-sm last:border-0">
                  <span>
                    <span className="mr-2 font-bold text-destaque-texto">#{index + 4}</span>
                    {item.nome}
                  </span>
                  <span className="text-texto-suave">{item.aulas} aula(s)</span>
                </Reveal>
              ))}
            </ol>
          )}
        </Card>

        <Card className="flex flex-col gap-4">
          <h2 className="text-lg font-bold text-texto">Sua participação</h2>
          <Switch label="Aparecer no ranking" checked={aparecer === true} disabled={salvando} onChange={alternarPreferencia} />
          {aparecer === true && <Alert tone="sucesso">Seu nome aparece no ranking deste mês.</Alert>}
          {aparecer === false && <Alert tone="neutral">Seu perfil está oculto no ranking.</Alert>}
          {aparecer === null && <p className="text-sm text-texto-suave">Por padrão, você não aparece no ranking.</p>}
        </Card>
      </div>
    </div>
  );
}
