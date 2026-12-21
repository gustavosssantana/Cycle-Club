# PROGRESS-REDESIGN-3.md — Acabamento final

## Antes / depois de cada item

| # | Item | Antes | Depois |
|---|---|---|---|
| 1 | Ciclista | Boneco de palitinho fino (3-6px), parado ao lado da roda | Traços grossos (9-17px) com volume real, quadro preenchido, volante grande, pernas presas à manivela que gira |
| 2 | Contraste do texto da home | Parágrafo com `color:#09080e` (quase preto) sobre fundo escuro — **invisível** | `#d9d2e3` correto; causa raiz era uma colisão de nomes entre a classe `text-base` (tamanho de fonte do Tailwind) e o token de cor customizado `base` (nosso `#09080E`) — corrigido em 4 lugares, confirmado com axe-core (0 violações em 13 páginas/3 perfis) |
| 3 | Agenda desktop | `flex` sem largura fixa — conteúdo colado à esquerda, vão enorme à direita | `grid` com colunas fixas (88px / 1fr / 248px) — horário, aula+professor e vaga+botão sempre alinhados entre as linhas, botão sempre na borda direita |
| 4 | Mapa de bikes no celular | Ícone + número pequeno (9px) | Ícone some no celular, só o número (15px) — limpo como a referência 03 |
| 5 | Seed com HIIT/Bootcamp/Gym | Grade de hoje misturava 4 modalidades; comparativo de modalidades com 4 barras | Grade 100% bike, 9 nomes de aula diferentes (Energia da manhã, Giro Express, Power Ride, Sunrise Ride...); comparativo mostra aviso "só uma modalidade" em vez de gráfico sem graça |
| 6 | Demo da gestão | Ocupação de hoje 2%, recebido hoje R$0,00, gráfico com 1 pico só, inadimplência instável (21-25%) | Ocupação 75% (122/162), recebido hoje R$2.204,00, receita variada todo dia dos últimos 7, inadimplência 5,5% (controlada, alvo 3-8%), cartão Financeiro com barra de "meta do mês" |
| 7 | Barra lateral "termina no meio" | — | Reconferido com captura de viewport real rolada até o fim de uma página longa: a barra (`position:fixed`, `inset-y-0`) cobre a tela inteira corretamente, "Sair" visível no fim. O que aparecia cortado era o artefato conhecido de screenshot `fullPage` com elemento `fixed` (mesmo achado da 1ª rodada) — não um bug novo |
| 8 | Pré-venda: "Aula avulsa" sozinha | 3 cards em `grid-cols-2` — o 3º sobrava numa linha | "2 + destaque": "Primeira experiência" vira um card maior com selo "Mais popular" e preço grande; os outros dois dividem a coluna ao lado |
| 9 | Professor: presença | Toque salva na hora, sem indicação visível | Mantido o salvamento automático (motivo: perder tudo que não foi salvo se a conexão cair no meio de uma aula ao vivo é pior que um botão único) + selo "✓ Salvo" por 2,5s a cada toque + resumo fixo acima da barra inferior, sempre visível |

## [RESUMO PARA O GUSTAVO]

Oi, Gustavo! Esses foram os pontos que você e o revisor viram nas capturas de 18/12 — fui item por item, sempre
olhando a captura antes de mexer e depois de corrigir.

**Achado mais importante**: o texto sumido da home não era só estética — era uma colisão de nomes de verdade. O
Tailwind tem uma classe `text-base` pronta (tamanho de fonte, 16px) e o nosso token de cor "base" (o fundo quase
preto) também gerava uma classe `text-base` (cor) — as duas tinham o mesmo nome. Em 4 lugares do código eu tinha
escrito `text-base` querendo dizer "tamanho normal" e sem querer pintei o texto da cor do fundo. Troquei pelas
classes certas e também fiz uma varredura com uma ferramenta de acessibilidade (axe-core) em 13 páginas dos 3
perfis — zero problemas de contraste agora, e deixei esse script pronto (`scripts/check-contrast.mjs`) pra rodar
de novo sempre que quiser.

**Ciclista**: troquei traços finos por traços grossos de ponta arredondada — mesmo estilo "silhueta com contorno
neon" que você aprovou como alternativa, só que com peso de verdade. Bike indoor com volante grande, quadro
preenchido, ciclista inclinado pra frente pedalando.

**Agenda e mapa de bikes**: a agenda do desktop virou uma grade de colunas de verdade (não mais "flex" sem
largura fixa) — agora toda linha alinha, e o botão sempre encosta na borda direita. No mapa de bikes do celular,
tirei o ícone e deixei só o número bem grande, igual à sua referência.

**O estúdio é só bike, pra valer agora**: troquei a grade de demonstração inteira pra só aulas de bike (antes
ainda tinha HIIT/Bootcamp/Gym escondidos no painel da gestão e no comparativo de modalidades) — 9 nomes de aula
diferentes ao longo do dia. O "Comparativo de modalidades" mostra um aviso em vez de um gráfico de 1 barra só.

**Demo da gestão parecia um estúdio vazio — agora parece um estúdio em funcionamento**: o motivo técnico é que os
dados antigos só geravam reserva pra aulas que JÁ tinham acontecido — hoje e os próximos 14 dias ficavam quase
sem nada. Criei reservas de verdade pra essas aulas (60-90% de ocupação, sorteado por aula) e vendas variadas em
cada um dos últimos 7 dias, além de um lote de recebíveis deste mês com inadimplência controlada (5,5%, dentro do
3-8% pedido) — nada mais ao acaso. O cartão Financeiro ganhou uma barra de "meta do mês" pra não ficar com espaço
vazio embaixo.

**Barra lateral**: conferi de novo com a página rolada até o fim de verdade (não só a captura de página inteira)
— ela já cobre a tela certinho. O que parecia "cortado" nas capturas é um efeito conhecido de como o Playwright
tira screenshot de página inteira com elementos fixos (o mesmo já visto na 1ª rodada) — não um bug.

**Pré-venda**: os 3 cards agora formam "2 + destaque" — "Primeira experiência" (a oferta principal pra quem nunca
veio) ganhou um cartão maior com selo "Mais popular" e preço em destaque; os outros dois ("Aula avulsa") dividem
a coluna ao lado, sem sobrar sozinhos numa linha.

**Professor**: mantive o salvamento automático a cada toque (decisão registrada em `DECISIONS.md` — é mais seguro
numa aula ao vivo do que um botão único "salvar tudo"), mas agora aparece "✓ Salvo" por alguns segundos a cada
toque, e um resumo (reservados/presentes/pendentes) fica sempre visível, grudado acima da barra de navegação,
mesmo rolando a lista.

**Verificação, tudo passou:**
- `pnpm typecheck`, `pnpm lint`, `pnpm test` (189+2), `pnpm e2e` (60) — verdes (precisei excluir a conta de teste
  "Pedro Teste" do sorteio de reservas futuras no seed — sem isso, ele podia cair com o dia já lotado antes do
  teste de ponta a ponta nem começar).
- Checagem automática de contraste (axe-core): 0 violações em 13 páginas.
- Build de produção: maior página 151KB (limite 200KB).
- `pnpm shots depois`: 247 capturas, 0 falhas.
- 5 vídeos regravados em `design/review/animacoes/`.

**Deixei `pnpm dev` rodando** no final, com o banco recém semeado.

---

## Checklist

- [x] 1. Ciclista com qualidade de ilustrador (bike indoor de verdade, corpo com volume, pedalada em círculo)
- [x] 2. Contraste do texto da home (mínimo 4.5:1, checado com axe-core)
- [x] 3. Agenda desktop: colunas alinhadas (horário / aula+professor / vagas / botão)
- [x] 4. Mapa de bikes no celular: círculos maiores, só número (sem ícone), palco do professor maior
- [x] 5. Seed só bike (sem HIIT/Bootcamp/Gym na grade/demo), nomes de aula, comparativo de modalidades some com 1 só
- [x] 6. Demo da gestão cheio (ocupação 60-90%, receita todo dia, transações variadas, inadimplência 3-8%)
- [x] 7. Barra lateral ocupando a altura toda (fixa/sticky) em páginas longas — reconferido, já estava correto
- [x] 8. Pré-venda: 3 cards em uma linha / destaque pra Primeira experiência
- [x] 9. Professor: indicador "Salvo ✓" por toque + resumo fixo no rodapé
- [x] 10. Verificação completa + 5 vídeos regravados
- [x] 11. Merge pra master

Decisões tomadas sem perguntar vão para `DECISIONS.md`.
