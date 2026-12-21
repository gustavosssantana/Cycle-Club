# AJUSTES-PREVENDA.md — correções vistas nas capturas de 17/12

> Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do `CLAUDE.md`. Relatório curto no fim do `PROGRESS-PLANOS.md`
> (seção "Ajustes pré-venda"). Confira cada item **olhando as capturas** (`pnpm shots depois`), não só nos testes.

1. **Fonte do título quebrando acentos**: em "INAUGURAÇÃO 6 DE MARÇO DE 2027" (e "FOTOS DO PROJETO") a fonte
   pincelada não tem "Ç/Ã", então metade do título aparece em outra fonte ("INAUGURAÇão"). Verifique todos os
   títulos com essa fonte no site inteiro. Solução: fonte com os glifos do português, ou usar essa fonte só em
   textos sem acento e a fonte de títulos padrão nos outros. Não pode haver mistura de fontes numa palavra.
2. **Nomes internos aparecendo para o público**: na pré-venda aparecem "CC Addon 4", "CC Combo Ilimitado" etc.
   O código "CC ..." é só para a gestão/EVO. Adicione um **nome de exibição** editável na gestão e use no site:
   - Já sou aluno Overall: "4 aulas por mês", "8 aulas por mês ★", "Ilimitado (1 aula/dia)"
   - Combo: "Musculação + 4 aulas/mês", "Musculação + 8 aulas/mês", "Musculação + studio ilimitado ★"
   - Só studio: "Anual ilimitado", "Mensal sem fidelidade", "Pacote 5 aulas", "Pacote 10 aulas", "Pacote 20 aulas",
     "Aula avulsa", "Aula avulsa (aluno Overall)", "Primeira experiência — 2 aulas"
   Add-on mostra o preço como "+R$ 89/mês" (é um adicional ao plano atual). Mesma regra na Loja do aluno.
3. **Faltam planos na pré-venda**: só aparecem os anuais. Mostre também os **pacotes 5/10/20** (preço total e
   validade 45/90/180 dias, parcelamento 2x/3x/5x), a **aula avulsa** (R$ 49 / aluno Overall R$ 39) e a
   **Primeira experiência** (2 aulas por R$ 39, validade 30 dias, 1 por CPF) com destaque e botão próprio.
   O texto de pagamento repetido em todo card polui: deixe uma linha curta por card e o texto completo uma vez só
   no fim do grupo.
4. **Mapa das bikes cortado no celular (390px)**: as fileiras de 9 bikes saem da tela (bikes 06–09 e 15–18 cortadas,
   sem indicação). Faça caber na largura (bikes menores, mantendo toque ≥ 44px) ou, se não couber, rolagem horizontal
   com sombra/seta indicando que tem mais. Teste em 360px também.
5. **"Sua bike: 0–"** antes de escolher: mostre "Escolha uma bike no mapa" até o aluno selecionar.
6. **Rodapé**: "Bike indoor, HIIT, Bootcamp e Gym" — confirme que essas modalidades existem no studio; se a grade real
   ainda não está definida, deixe só "Cycle Club Overall · dentro da Overall Sports — Butantã, São Paulo" e
   anote a dúvida para o Gustavo.

Verificação: `pnpm typecheck && pnpm lint && pnpm test`, `pnpm e2e`, `pnpm shots depois`, e olhar as capturas da home
(390/820/1440) e da aula com mapa (360/390/820) antes de fechar.
