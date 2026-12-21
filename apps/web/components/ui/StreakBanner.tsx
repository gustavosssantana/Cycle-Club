import { Flame } from "lucide-react";
import { Card } from "./Card";

/**
 * REDESIGN-4.md item 5(e): sequência semanal visível e animada no painel do
 * aluno — já existia calculada (`/aluno/conquistas`) e exibida só dentro da
 * página de Conquistas; aqui fica em destaque logo na entrada, reforçando o
 * hábito a cada acesso (sem duplicar o cálculo no back-end).
 */
export function StreakBanner({ semanas }: { semanas: number }) {
  if (semanas < 1) return null;

  return (
    <Card className="mb-6 flex items-center gap-3 border-destaque/30 bg-gradient-to-r from-destaque/15 to-transparent py-4">
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center">
        <Flame className="h-7 w-7 fill-current text-realce motion-safe:animate-pulse-glow" aria-hidden />
      </span>
      <p className="text-sm font-bold text-texto">
        {semanas} semana{semanas === 1 ? "" : "s"} seguida{semanas === 1 ? "" : "s"} pedalando 🔥
      </p>
    </Card>
  );
}
