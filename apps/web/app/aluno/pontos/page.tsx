"use client";

import { useState } from "react";
import { Ticket } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { Alert, ErrorState } from "../../../components/ui/Feedback";
import { SkeletonStats } from "../../../components/ui/Skeleton";

interface Pontos {
  saldo: number;
  proximoCupomEm: number;
}

export default function PontosPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<Pontos>("/aluno/pontos"));
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [resgatando, setResgatando] = useState(false);

  async function resgatar() {
    setErro(null);
    setMensagem(null);
    setResgatando(true);
    try {
      const resultado = await api.post<{ cupom: string }>("/aluno/pontos/resgatar");
      setMensagem(`Cupom gerado: ${resultado.cupom}`);
      reload();
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Não foi possível resgatar.");
    } finally {
      setResgatando(false);
    }
  }

  if (loading) return <SkeletonStats cartoes={2} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <div>
      <PageHeader eyebrow="Seu ritmo, sua evolução" title="Pontos" description="Seu movimento vale mais." />

      {mensagem && (
        <div className="mb-4">
          <Alert tone="sucesso">{mensagem}</Alert>
        </div>
      )}
      {erro && (
        <div className="mb-4">
          <Alert tone="perigo">{erro}</Alert>
        </div>
      )}

      <Card className="bg-[radial-gradient(at_top,#5b1746,#191022_70%)] p-9 text-center">
        <p className="text-sm text-texto-suave">Saldo disponível</p>
        <p className="mt-2 text-5xl font-bold text-realce">
          {data.saldo} <small className="text-[1rem] font-normal text-texto-suave">pontos</small>
        </p>
        <p className="mt-3 text-sm text-texto-suave">Troque seus pontos por cupons para a próxima compra.</p>
      </Card>

      <Card className="mt-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Ticket className="h-5 w-5 text-realce" aria-hidden />
            <div>
              <p className="font-bold text-texto">Cupom de desconto</p>
              <p className="text-xs text-texto-suave">
                {data.proximoCupomEm === 0 ? "Pronto para resgatar!" : `Faltam ${data.proximoCupomEm} ponto(s) para o próximo cupom.`}
              </p>
            </div>
          </div>
          <Button loading={resgatando} disabled={data.proximoCupomEm > 0} onClick={resgatar}>
            Trocar pontos
          </Button>
        </div>
      </Card>
    </div>
  );
}
