import { PublicNav } from "../layout/PublicNav";
import { PublicFooter } from "../layout/PublicFooter";
import { BrushTitle } from "../ui/BrushTitle";
import { FundoStudio } from "../ui/FundoStudio";

export function AuthCard({
  title,
  highlight,
  subtitle,
  children,
}: {
  title: string;
  /** Trecho do título a destacar em magenta + sublinhado — ex.: "PEDALAR?" em "BORA PEDALAR?". */
  highlight?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav />
      <main className="mx-auto grid w-full max-w-[1200px] flex-1 lg:grid-cols-2">
        {/* REDESIGN-2.md, auditoria item 2: era uma foto de banco de imagens
            (halteres de musculação — nada a ver com o estúdio) com o título
            quase ilegível sobre ela. Trocada pela ilustração própria do
            ciclista + fundo sólido (sem foto), com o título sempre sobre um
            degradê opaco suficiente pro contraste nunca depender da imagem. */}
        {/* REDESIGN-3.md item 1 (correção de layout): esta coluna é um irmão
            de grid do formulário, que estica os dois à mesma altura — num
            formulário longo (cadastro), isso esticava o painel e jogava a
            ilustração/decoração pra muito abaixo da dobra. `sticky` +
            `h-screen` prende este painel na altura da tela, sempre, não
            importa o tamanho do formulário ao lado. */}
        <section className="tema-fixo-noite relative isolate sticky top-0 hidden h-screen overflow-hidden border-r border-borda bg-gradient-to-br from-[#1c0f2e] to-[#0b0712] lg:flex lg:flex-col lg:justify-center lg:p-16">
          <FundoStudio variante="entrada" />
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Cycle Club Overall · Indoor Cycling</p>
          <BrushTitle highlight="LIMITE." size="lg" className="mt-6 !text-5xl">
            SINTA A ENERGIA. SUPERE O SEU LIMITE.
          </BrushTitle>
          <p className="mt-5 max-w-sm text-sm text-[#d9d2e3]">
            Seu treino, sua comunidade e sua próxima conquista começam aqui.
          </p>
        </section>

        <section className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center overflow-hidden px-5 py-10 sm:px-8 sm:py-14">
          <FundoStudio variante="entrada" />
          {/* size="md": a coluna do formulário é sempre estreita
              (max-w-md) — o "lg" padrão (60px) do resto do site estoura
              títulos mais longos como "SEU PRIMEIRO GIRO." aqui. */}
          <BrushTitle highlight={highlight} size="md">
            {title}
          </BrushTitle>
          {subtitle && <p className="mt-2 text-sm text-texto-suave">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}
