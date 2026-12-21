export function PublicFooter() {
  return (
    <footer className="mx-auto flex max-w-[1200px] flex-col gap-2 border-t border-borda px-5 py-6 text-xs text-texto-suave sm:flex-row sm:items-center sm:justify-between sm:px-10">
      {/*
       * REDESIGN-2.md item 4: a segunda linha ("Bike indoor, HIIT,
       * Bootcamp e Gym", texto da PLANOS.md item 3) descrevia a Overall
       * Sports inteira, não o Cycle Club — confirmado pelo Gustavo nesta
       * rodada que o estúdio Cycle Club é só indoor cycling. Removida
       * daqui (site/sistema do Cycle Club); as outras modalidades
       * continuam existindo na Overall Sports como um todo.
       */}
      <span>Cycle Club Overall · dentro da Overall Sports — Butantã, São Paulo</span>
    </footer>
  );
}
