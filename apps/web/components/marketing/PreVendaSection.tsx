"use client";

import { useEffect, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import { api } from "../../lib/api";
import { useApiData } from "../../lib/useApiData";
import { formatCents } from "../../lib/format";
import { Card } from "../ui/Card";
import { LinkButton } from "../ui/Button";
import { Skeleton } from "../ui/Skeleton";

interface PlanoPublico {
  id: string;
  codigo: string;
  nome: string;
  tipo: "PACOTE_CREDITO" | "PLANO_MENSAL";
  grupo: "JA_ALUNO_OVERALL" | "COMBO" | "SO_STUDIO";
  precoCents: number;
  ehAdicional: boolean;
  creditos: number | null;
  duracaoDias: number | null;
  textoPagamento: string;
  destaque: boolean;
}

interface PreVendaDTO {
  inauguracaoEm: string;
  faseAtual: "PRE_VENDA" | "INAUGURACAO" | "REGULAR";
  founderLimite: number;
  founderVendidos: number;
  founderVagasRestantes: number;
  planos: PlanoPublico[];
  textoCombo: string;
  textoPagamentoDetalhado: string;
  fotos: Array<{ id: string; url: string; caption: string | null }>;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3333";
const GRUPO_TITULO: Record<PlanoPublico["grupo"], string> = {
  JA_ALUNO_OVERALL: "Já sou aluno Overall",
  COMBO: "Combo (Overall + Studio)",
  SO_STUDIO: "Só studio",
};
const GRUPOS_ORDEM: PlanoPublico["grupo"][] = ["JA_ALUNO_OVERALL", "COMBO", "SO_STUDIO"];
const TOTAL_SLOTS_GALERIA = 6;

/**
 * REDESIGN-2.md, pedido extra C.7: "contador da pré-venda com dígitos
 * virando". Cada dígito é um `span` com `key` própria — quando o número
 * muda (a cada minuto, ou ao abrir a página), o React desmonta/remonta só
 * aquele dígito, disparando a animação de entrada de novo nele (mesmo
 * truque de "trocar a key reinicia a animação CSS" já usado no `KpiCard`
 * do painel de gestão).
 */
function DigitosVirando({ texto }: { texto: string }) {
  return (
    <span className="inline-flex">
      {texto.split("").map((char, i) => (
        <span key={`${i}-${char}`} className="inline-block motion-safe:animate-digit-in" style={{ animationDelay: `${i * 20}ms` }}>
          {char}
        </span>
      ))}
    </span>
  );
}

function useContagemRegressiva(dataIso: string) {
  const [dias, setDias] = useState<number | null>(null);
  useEffect(() => {
    function calcular() {
      const alvo = new Date(`${dataIso}T00:00:00-03:00`).getTime();
      const diff = alvo - Date.now();
      setDias(Math.max(0, Math.ceil(diff / 86_400_000)));
    }
    calcular();
    const id = setInterval(calcular, 60_000);
    return () => clearInterval(id);
  }, [dataIso]);
  return dias;
}

function PrecoPlano({ plano, className }: { plano: PlanoPublico; className?: string }) {
  return (
    <p className={className ?? "mt-1 text-xl font-bold text-texto"}>
      {plano.ehAdicional && "+"}
      {formatCents(plano.precoCents)}
      {plano.tipo === "PLANO_MENSAL" && <span className="ml-1 text-xs font-normal text-texto-suave">/mês</span>}
    </p>
  );
}

export function PreVendaSection() {
  const { data, loading, error } = useApiData(() => api.get<PreVendaDTO>("/pre-venda"));
  const dias = useContagemRegressiva(data?.inauguracaoEm ?? "2027-03-06");

  // PLANOS.md item 3: já na inauguração/regular, a faixa de pré-venda some —
  // vira só o checkout normal (loja do aluno).
  if (!loading && !error && data && data.faseAtual !== "PRE_VENDA") return null;

  // AJUSTES-PREVENDA.md item 3: "Aula avulsa" e "Primeira experiência" ganham
  // card e botão próprios, fora da tabela agrupada por plano.
  const planosAgrupados = data?.planos.filter((p) => !p.destaque) ?? [];
  const planosDestaque = data?.planos.filter((p) => p.destaque) ?? [];

  return (
    <section id="pre-venda" className="border-b border-borda px-5 py-14 sm:px-10">
      <div className="mx-auto max-w-[1180px]">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Pré-venda</p>
        <h2 className="mt-2 font-display text-3xl text-texto sm:text-4xl">Inauguração 6 de março de 2027</h2>
        <p className="mt-3 max-w-2xl text-sm text-texto-suave">
          O menor preço do studio é agora — travado por 12 meses nos planos anuais contratados na pré-venda.
        </p>

        {loading && <Skeleton className="mt-8 h-10 w-64" />}
        {!loading && dias !== null && (
          <p className="mt-6 text-2xl font-bold text-texto">
            {dias === 0 ? (
              "É hoje!"
            ) : (
              <>
                Faltam <DigitosVirando texto={String(dias)} /> dia{dias === 1 ? "" : "s"} para a inauguração
              </>
            )}
          </p>
        )}

        {data && (
          <div className="mt-3 max-w-sm">
            <p className="text-sm text-texto-suave">
              {data.founderVagasRestantes > 0
                ? `${data.founderVagasRestantes} de ${data.founderLimite} vagas de fundador (planos ilimitados) restantes.`
                : "As vagas de fundador (planos ilimitados) da pré-venda esgotaram — eles voltam a ser vendidos na inauguração."}
            </p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-raised">
              {(() => {
                const pct = data.founderLimite > 0 ? Math.min(1, data.founderVendidos / data.founderLimite) : 0;
                return (
                  <div
                    className="h-full origin-left rounded-full bg-aviso animate-draw-x"
                    style={{ "--draw-x-to": pct, transform: `scaleX(${pct})` } as React.CSSProperties}
                  />
                );
              })()}
            </div>
          </div>
        )}

        {planosAgrupados.length > 0 && (
          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {GRUPOS_ORDEM.map((grupo) => {
              const planosDoGrupo = planosAgrupados.filter((p) => p.grupo === grupo);
              if (planosDoGrupo.length === 0) return null;
              return (
                <Card key={grupo} className="flex flex-col gap-3">
                  <h3 className="font-bold text-texto">{GRUPO_TITULO[grupo]}</h3>
                  {planosDoGrupo.map((p) => (
                    <div key={p.id} className="border-t border-borda pt-3 first:border-0 first:pt-0">
                      <p className="text-sm font-bold text-texto">{p.nome}</p>
                      <PrecoPlano plano={p} />
                      <p className="mt-1 text-xs text-texto-suave">{p.textoPagamento}</p>
                    </div>
                  ))}
                </Card>
              );
            })}
          </div>
        )}

        {/* REDESIGN-3.md item 8: eram 3 cards em `sm:grid-cols-2` — o 3º
            ("Aula avulsa") ficava sozinho numa linha. Vira "2 + destaque":
            a "Primeira experiência" (a oferta principal pra quem nunca
            veio) ganha um card maior e com mais destaque visual; os outros
            dois dividem a coluna ao lado, sempre em linha completa. */}
        {planosDestaque.length > 0 && (
          <div className="mt-5 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
            {(() => {
              const principal = planosDestaque.find((p) => p.nome.includes("Primeira experiência")) ?? planosDestaque[0];
              const outros = planosDestaque.filter((p) => p.id !== principal.id);
              return (
                <>
                  <Card className="tema-fixo-noite relative flex flex-col gap-2 overflow-hidden border-2 border-aviso bg-gradient-to-br from-[#2b2305] to-[#1a1420]">
                    <span className="absolute right-0 top-5 rounded-l-full bg-aviso px-4 py-1 text-xs font-bold uppercase tracking-wide text-[#1b1600]">
                      Mais popular
                    </span>
                    <p className="max-w-[80%] text-lg font-bold text-texto">{principal.nome}</p>
                    <PrecoPlano plano={principal} className="mt-1 text-4xl font-bold text-texto" />
                    <p className="text-sm text-texto-suave">
                      {principal.creditos != null && `${principal.creditos} aula${principal.creditos > 1 ? "s" : ""}`}
                      {principal.duracaoDias ? ` · válido por ${principal.duracaoDias} dias` : ""} · {principal.textoPagamento}
                    </p>
                    <LinkButton href="/aluno/cadastro" className="mt-2 w-fit">
                      Experimentar agora →
                    </LinkButton>
                  </Card>

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    {outros.map((p) => (
                      <Card key={p.id} className="flex flex-col gap-2 border-destaque/40">
                        <p className="text-sm font-bold text-texto">{p.nome}</p>
                        <PrecoPlano plano={p} />
                        <p className="text-xs text-texto-suave">
                          {p.creditos != null && `${p.creditos} aula${p.creditos > 1 ? "s" : ""}`}
                          {p.duracaoDias ? ` · válido por ${p.duracaoDias} dias` : ""} · {p.textoPagamento}
                        </p>
                        <LinkButton href="/aluno/cadastro" variant="secondary" className="mt-1 w-fit">
                          Experimentar agora →
                        </LinkButton>
                      </Card>
                    ))}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {data && (
          <>
            <p className="mt-4 text-xs text-texto-suave">{data.textoPagamentoDetalhado}</p>
            <p className="mt-2 text-xs text-texto-suave">{data.textoCombo}</p>
          </>
        )}

        <div className="mt-6">
          <LinkButton href="/aluno/cadastro">Garantir meu lugar na pré-venda →</LinkButton>
        </div>

        <h3 className="mt-14 font-display text-2xl text-texto">Fotos do projeto</h3>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: TOTAL_SLOTS_GALERIA }, (_, i) => {
            const foto = data?.fotos[i];
            if (foto) {
              return (
                // eslint-disable-next-line @next/next/no-img-element -- vem do servidor da própria API (upload da gestão), fora do domínio do Next
                <img
                  key={foto.id}
                  src={`${API_BASE_URL}${foto.url}`}
                  alt={foto.caption ?? "Foto do projeto Cycle Club"}
                  loading="lazy"
                  className="aspect-square w-full rounded-card border border-borda object-cover"
                />
              );
            }
            return (
              <div
                key={`placeholder-${i}`}
                className="flex aspect-square w-full items-center justify-center rounded-card border border-dashed border-borda bg-base-elevated text-texto-suave"
              >
                <ImageIcon className="h-6 w-6" aria-hidden />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
