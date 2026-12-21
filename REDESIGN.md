# REDESIGN.md — Novo visual do Cycle Club (referências do ChatGPT) + animações

> Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do `CLAUDE.md`. Relatório em **`PROGRESS-REDESIGN.md`** (resumo em português
> simples no topo). Trabalhe numa branch `redesign` a partir da `master`; merge só com tudo verde (mesma regra do
> `NEXT15.md`: se não terminar, a `master` fica intacta para a demonstração de segunda).
> Se o `AJUSTES-PREVENDA.md` ainda não estiver concluído, termine ele primeiro.

## Referências
As telas em `design/referencia-v2/` foram aprovadas pelo Gustavo como **base**. O pedido dele: "quero **muito melhor**
que isso e **com animações**". Ou seja: siga a linguagem visual dessas imagens e eleve o acabamento; não copie
pixel a pixel, e não perca nada que já funciona (todas as funções, testes e o anti-botão-fantasma continuam valendo).

| Arquivo | Tela |
|---|---|
| 01-login-celular / 05-login-desktop | Login do aluno ("BORA PEDALAR?") |
| 04-cadastro-desktop | Cadastro ("SEU PRIMEIRO GIRO.") |
| 02-agenda-desktop | Agenda do aluno com barra lateral no desktop |
| 03-escolher-bike-celular / 06-escolher-bike-desktop | Escolher bike (mapa) |
| 07-reservas-celular / 08 (parte de baixo) | Minhas reservas (Próximas / Histórico) |
| 08 (parte de cima) | Meus créditos (total, pacotes com validade, histórico) |
| 09 | Presença do professor (tablet) e Painel de gestão |

Ignore a última imagem do lote, com fundo branco e o rótulo "Student": está fora da identidade.

## Linguagem visual (das referências)
- Fundo quase preto com **pinceladas magenta** (`#FF0F6B`) nos cantos e **silhueta de bike em neon** desfocada ao fundo
  nas telas de entrada (login, cadastro, home). Use SVG ou CSS, leve; nada de imagem pesada.
- Títulos na **fonte pincelada** com uma palavra em magenta e um **sublinhado em pincel amarelo** (`#F7F42D`), além de
  **"faíscas"** amarelas (3 tracinhos) ao lado. Exemplos: "BORA **PEDALAR?**", "MINHAS **RESERVAS**", "ESCOLHER BIKE".
  A fonte precisa ter os acentos do português (Ç, Ã, É, Ê, Õ): se a Batsand não tiver, troque por uma pincelada que tenha.
  Nenhuma palavra pode sair com duas fontes misturadas.
- **Logo**: use sempre o logo oficial que está em `design/marca/`, nunca o desenhado pelo ChatGPT.
- Cartões com borda roxa sutil, ícones em linha fina magenta/amarelo, pílulas de status (Confirmada em amarelo-verde,
  Cancelada em cinza, Pago, Pendente).
- **Mapa de bikes**: círculos numerados 01–18 em 2 fileiras de 9 e um "palco" do professor no topo, com ícone de bike
  e raios amarelos. Estados: livre (contorno branco), ocupada (roxo preenchido), manutenção (amarelo com chave),
  **a minha** (magenta preenchido). **Tem que caber inteiro em 360px e 390px**: círculo visual de no mínimo 36px com
  área de toque de 44px. Abaixo, o destaque "Sua bike: **12**" grande (antes de escolher: "Escolha uma bike no mapa").
  No desktop, painel lateral "Sua bike" com o número gigante e o botão Confirmar.
- **Agenda**: faixa de dias em cartões (dia selecionado em magenta) e lista de aulas com horário grande, nome da aula,
  professor, 45 min, vagas livres (ícone amarelo) e botão "Escolher vaga"; aula lotada mostra "Lotada" e
  "Entrar na lista de espera".
- **Créditos**: cartão "TOTAL DISPONÍVEL **9 AULAS**" no topo; cada pacote com barra de progresso, "Válido até" e alerta
  amarelo "2 créditos vencem em 10 dias"; histórico com -1/+10; botão grande "COMPRAR CRÉDITOS".
- **Professor (tablet)**: lista com número da bike, nome, checkbox Presente/Pendente; card "Resumo da turma"
  (reservados/18, presentes, pendentes); botão "SALVAR PRESENÇA".
- **Gestão**: barra lateral, cards de KPI (reservas, aulas hoje, ocupação %, recebido hoje), barras de ocupação por
  aula, bloco Financeiro (recebido no mês, a receber, inadimplência), gráfico de receita dos últimos 7 dias com área
  em degradê magenta, transações recentes.
- Navegação: celular com barra inferior (Início, Aulas/Agenda, Reservas, Créditos, Perfil); desktop do aluno com
  barra lateral (Agenda, Reservas, Créditos, Planos, Perfil), como na referência 02.
- Aplique a mesma linguagem nas telas que não têm referência (home/pré-venda, loja, planos, perfil, conquistas,
  ranking, todas as telas da gestão e do professor) para o site inteiro ficar com cara de um produto só.

## Animações (o "muito melhor")
Regras: só `transform` e `opacity` (60 fps no celular), duração entre 150 e 400 ms, nada que atrase o uso, e tudo
desligado com `prefers-reduced-motion`. Prefira CSS/Tailwind (keyframes). Se precisar de biblioteca, use `motion` com
`LazyMotion` e carregue só nas telas que usam. **Nenhuma página pode passar de 200 KB** (meta da Fase 2).
- Entrada das telas: conteúdo sobe e aparece em cascata (cartões um depois do outro, ~40 ms de intervalo).
- Títulos: o sublinhado em pincel "se desenha" da esquerda para a direita e as faíscas piscam uma vez.
- Pinceladas e bike neon do fundo: leve pulsar/brilho lento e parallax sutil ao rolar ou mexer o mouse no desktop.
- Mapa de bikes: as bikes entram em onda (01→18); ao tocar, a bike "estala" (scale 0.9 → 1.08 → 1) com anel magenta
  expandindo; o número em "Sua bike" troca com animação de contador; bike que ficou ocupada por outra pessoa
  (conflito) treme e fica roxa, com o aviso "Essa bike acabou de ser ocupada".
- Confirmar reserva: botão vira carregando e depois um check animado; tela de sucesso com confete leve em magenta e
  amarelo (uma vez, curto).
- Agenda: troca de dia com deslize horizontal do conteúdo; indicador do dia selecionado desliza entre os cartões.
- Abas (Próximas/Histórico, filtros): indicador deslizante.
- Créditos: barras de progresso enchem ao abrir; o total "9 AULAS" conta de 0 até o valor.
- Gestão: KPIs contam até o valor; barras de ocupação crescem; o gráfico de receita desenha a linha e depois a área.
- Professor: marcar presença com check animado e o resumo da turma atualizando com contador.
- Botões: leve brilho/elevação no hover (desktop) e afundar no toque (celular). Skeletons continuam no carregamento.
- Contagem regressiva da pré-venda com os dígitos virando.

## Verificação (igual às rodadas anteriores)
- `pnpm typecheck && pnpm lint && pnpm test`, `pnpm e2e` (todos verdes, incluindo o anti-botão-fantasma)
- `pnpm shots depois` em 360, 390, 820, 1180 e 1440. **Olhe as capturas**: nada cortado, nada sobreposto (atenção ao
  menu inferior cobrindo botões), nenhum `null`, nenhuma palavra com fonte misturada, mapa inteiro em 360px.
- Build de produção com o dev parado: todas as páginas < 200 KB.
- `pnpm demo` sobe e as animações rodam lisas; teste com "reduzir movimento" ligado.
- Gere 2 ou 3 GIFs ou vídeos curtos (Playwright) mostrando as animações principais (escolher bike, confirmar reserva,
  painel de gestão) em `design/review/animacoes/` para o Gustavo ver.
