import Link from "next/link";
import { User, Bike, BarChart3 } from "lucide-react";
import { PublicNav } from "../components/layout/PublicNav";
import { PublicFooter } from "../components/layout/PublicFooter";
import { LinkButton } from "../components/ui/Button";
import { PreVendaSection } from "../components/marketing/PreVendaSection";
import { BrushTitle } from "../components/ui/BrushTitle";
import { FundoStudio } from "../components/ui/FundoStudio";
import { Reveal } from "../components/ui/Reveal";

const acessos = [
  { href: "/aluno/login", titulo: "Sou aluno", descricao: "Sua próxima conquista começa com uma reserva.", icon: User },
  { href: "/professor/login", titulo: "Sou professor", descricao: "Sua energia transforma cada aula.", icon: Bike },
  { href: "/gestao/login", titulo: "Sou da gestão", descricao: "A operação do seu estúdio, em um só lugar.", icon: BarChart3 },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNav />
      <main className="mx-auto w-full max-w-[1440px] flex-1">
        <section className="tema-fixo-noite relative isolate overflow-hidden border-b border-borda bg-gradient-to-br from-[#190c28] to-[#09070f] px-5 py-14 sm:px-10 lg:min-h-[640px] lg:py-0">
          <FundoStudio variante="entrada" />
          <div className="flex max-w-xl flex-col lg:min-h-[640px] lg:justify-center">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-realce">Cycle Club Overall · Indoor Cycling</p>
            <BrushTitle highlight="AQUI." size="lg" className="mt-6 !leading-[1.03]">
              SEU PRÓXIMO NÍVEL COMEÇA AQUI.
            </BrushTitle>
            <p className="mt-6 max-w-md text-[1rem] text-[#d9d2e3]">
              Indoor cycling de alta energia, dentro da Overall Sports — Butantã, São Paulo. Aulas
              intensas, comunidade que pedala junto e uma evolução que você sente a cada giro.
            </p>
            <LinkButton href="/experimental" className="mt-8 w-fit">
              Agendar aula experimental →
            </LinkButton>
          </div>
        </section>

        <section className="px-5 py-10 sm:px-10">
          <div className="grid gap-4 sm:grid-cols-3">
            {acessos.map(({ href, titulo, descricao, icon: Icon }, i) => (
              <Reveal key={href} index={i} as={Link} href={href} className="group rounded-card border border-borda bg-base-elevated p-6 transition hover:-translate-y-1 hover:border-destaque">
                <Icon className="mb-6 h-7 w-7 text-destaque" aria-hidden />
                <h2 className="text-lg font-bold text-texto">{titulo}</h2>
                <p className="mt-1 text-sm text-texto-suave">{descricao}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <PreVendaSection />
      </main>
      <PublicFooter />
    </div>
  );
}
