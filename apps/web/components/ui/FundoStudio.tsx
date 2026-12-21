import clsx from "clsx";
import { CyclistPedaling, SpeedLines, WheelCloseup } from "./Illustrations";

/**
 * REDESIGN-2.md, pedido extra B: fundo com "gente pedalando" (ilustração
 * própria, nunca foto de banco de imagens) nas telas de entrada e, mais
 * discreto, no resto do sistema. Substitui `BrushBackdrop` (que já cobria
 * só as pinceladas + silhueta simples) — mantém as pinceladas e adiciona a
 * ilustração do ciclista + linhas de velocidade.
 *
 * `variante="entrada"`: home/login/cadastro/sucesso da reserva — ciclista
 * grande, bem visível, mais contraste de cor.
 * `variante="discreta"`: cabeçalho da área do aluno, topo da agenda,
 * estados vazios, painel do professor/gestão — baixa opacidade, não disputa
 * com o conteúdo.
 *
 * Precisa de um ancestral `relative` (e idealmente `overflow-hidden`) —
 * este componente só se posiciona `absolute inset-0`, atrás do conteúdo.
 */
export function FundoStudio({ variante = "discreta" }: { variante?: "entrada" | "discreta" }) {
  const destaque = variante === "entrada";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div
        className={clsx(
          "absolute -left-28 -top-28 rounded-full bg-destaque blur-3xl motion-safe:animate-pulse-glow",
          destaque ? "h-80 w-80 opacity-30" : "h-56 w-56 opacity-[0.12]",
        )}
      />
      <div
        className={clsx(
          "absolute -bottom-32 -right-24 rounded-full bg-destaque blur-3xl motion-safe:animate-pulse-glow",
          destaque ? "h-[26rem] w-[26rem] opacity-20" : "h-64 w-64 opacity-[0.08]",
        )}
        style={{ animationDelay: "1.4s" }}
      />

      {destaque && (
        <SpeedLines className="absolute inset-x-0 top-6 h-24 opacity-70 sm:top-10" />
      )}

      {/* Altura fixa (não %): o painel esquerdo do AuthCard muda de altura
          conforme o formulário (login é curto, cadastro é longo) — uma
          altura em % da seção fazia a ilustração esticar e colidir com o
          texto em telas mais altas. Fixa em px, sempre ancorada no canto
          inferior direito, do mesmo tamanho em qualquer formulário. */}
      <CyclistPedaling
        className={clsx(
          "absolute bottom-6 right-[-4%] h-auto",
          destaque ? "w-[260px] opacity-30 sm:w-[320px]" : "w-[150px] opacity-[0.06] sm:w-[200px]",
        )}
      />

      {destaque && <WheelCloseup className="absolute -left-10 top-1/3 h-40 w-40 opacity-[0.07] sm:h-56 sm:w-56" />}
    </div>
  );
}
