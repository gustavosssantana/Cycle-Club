"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { ShoppingCart } from "lucide-react";
import { api, ApiError } from "../../../lib/api";
import { useApiData } from "../../../lib/useApiData";
import { formatCents } from "../../../lib/format";
import { PageHeader } from "../../../components/ui/PageHeader";
import { Card } from "../../../components/ui/Card";
import { Button, LinkButton } from "../../../components/ui/Button";
import { ErrorState, EmptyState } from "../../../components/ui/Feedback";
import { SkeletonCards } from "../../../components/ui/Skeleton";
import { useToast } from "../../../components/ui/Toast";
import { Reveal } from "../../../components/ui/Reveal";

interface Produto {
  id: string;
  tipo: string;
  nome: string;
  descricao?: string;
  precoCents: number;
  creditos: number | null;
  duracaoDias: number | null;
  ehAdicional: boolean;
}

const TABS = [
  { value: "PACOTE_CREDITO", label: "Pacotes" },
  { value: "PLANO_MENSAL", label: "Planos" },
  { value: "EVENTO_ESPECIAL", label: "Eventos especiais" },
];

export default function LojaPage() {
  const { data, loading, error, reload } = useApiData(() => api.get<{ produtos: Produto[] }>("/aluno/produtos"));
  const toast = useToast();
  const [tipo, setTipo] = useState("PACOTE_CREDITO");
  const [addingId, setAddingId] = useState<string | null>(null);

  const produtosFiltrados = useMemo(() => data?.produtos.filter((p) => p.tipo === tipo) ?? [], [data, tipo]);

  async function adicionar(produtoId: string) {
    setAddingId(produtoId);
    try {
      await api.post("/aluno/carrinho/itens", { produtoId, quantidade: 1 });
      toast.show("Adicionado ao carrinho!", "sucesso");
    } catch (err) {
      toast.show(err instanceof ApiError ? err.message : "Não foi possível adicionar.", "erro");
    } finally {
      setAddingId(null);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Seu ritmo, seu plano"
        title="Loja"
        description="Escolha pacotes ou planos, com condições claras e compra rápida."
        action={
          <LinkButton href="/aluno/carrinho" variant="secondary">
            <ShoppingCart className="h-4 w-4" aria-hidden /> Ver carrinho
          </LinkButton>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo de produto">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setTipo(tab.value)}
            aria-pressed={tipo === tab.value}
            className={clsx(
              "min-h-control rounded-control border px-5 text-sm font-bold",
              tipo === tab.value ? "border-destaque bg-destaque text-[#140007]" : "border-borda text-texto-suave hover:border-destaque/60",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && <SkeletonCards />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && produtosFiltrados.length === 0 && (
        <EmptyState title="Nenhum produto disponível nesta categoria." />
      )}

      {!loading && !error && produtosFiltrados.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {produtosFiltrados.map((produto, i) => (
            <Reveal
              key={produto.id}
              index={i}
              as={Card}
              className={clsx("flex flex-col", produto.tipo === "PLANO_MENSAL" && "border-destaque shadow-[0_8px_50px_rgba(236,10,103,0.06)]")}
            >
              <p className="font-bold text-texto">{produto.nome}</p>
              {produto.descricao && <p className="mt-1 text-xs text-texto-suave">{produto.descricao}</p>}
              <p className="mt-4 text-[2.1rem] font-bold leading-none tracking-tight text-texto">
                {produto.ehAdicional && "+"}
                {formatCents(produto.precoCents)}
                {produto.tipo === "PLANO_MENSAL" && <span className="ml-1 text-sm font-normal text-texto-suave">/mês</span>}
              </p>
              <p className="mt-3 text-xs text-texto-suave">
                {produto.creditos === null ? "Aulas ilimitadas" : `${produto.creditos} crédito(s)`}
                {produto.duracaoDias ? ` · válido por ${produto.duracaoDias} dias` : ""}
              </p>
              <Button className="mt-5" loading={addingId === produto.id} onClick={() => adicionar(produto.id)}>
                Adicionar ao carrinho
              </Button>
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
