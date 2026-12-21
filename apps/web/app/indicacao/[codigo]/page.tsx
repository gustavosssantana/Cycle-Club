"use client";

import { useParams } from "next/navigation";
import { Gift } from "lucide-react";
import { PublicNav } from "../../../components/layout/PublicNav";
import { PublicFooter } from "../../../components/layout/PublicFooter";
import { Card } from "../../../components/ui/Card";
import { LinkButton } from "../../../components/ui/Button";

/**
 * Destino do link de indicação (seção 6.1.17 do CLAUDE.md: "link e código
 * pessoal"). O resgate em si acontece no checkout (campo "Código de
 * indicação" em /aluno/carrinho, após o indicado virar aluno pelo EVO) —
 * esta página só recebe quem clicou no link, explica o programa e leva
 * para a aula experimental, mostrando o código para usar depois na
 * primeira compra.
 */
export default function IndicacaoPage() {
  const params = useParams<{ codigo: string }>();
  const codigo = params.codigo?.toUpperCase();

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:px-0">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Você foi indicado</p>
        <h1 className="mt-3 text-2xl font-bold text-texto sm:text-3xl">Um amigo te convidou para o Cycle Club</h1>
        <p className="mt-1 text-sm text-texto-suave">
          Comece com uma aula experimental gratuita. Quando você fizer sua primeira compra, informe o código abaixo
          no carrinho para dar um presente a quem te indicou.
        </p>

        <Card className="mt-6 flex flex-col items-center gap-3 text-center">
          <Gift className="h-8 w-8 text-destaque" aria-hidden />
          <span className="text-xs font-bold uppercase tracking-wider text-texto-suave">Código de indicação</span>
          <span className="w-full rounded-control border border-dashed border-borda bg-base-elevated py-5 text-center text-2xl font-bold tracking-[0.08em] text-texto">
            {codigo}
          </span>
          <LinkButton href="/experimental" className="mt-2 w-full sm:w-auto">
            Agendar aula experimental
          </LinkButton>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
