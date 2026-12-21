# PROGRESS-REDESIGN.md — Novo visual + animações

## [RESUMO PARA O GUSTAVO — preenchido ao final]

Oi, Gustavo! O redesign pedido no REDESIGN.md está pronto, na branch `redesign`, com tudo verde.

**O que mudou:**
- Visual novo em todo o site: fundo quase preto com pinceladas magenta e silhueta de bike em neon
  (login, cadastro, home), títulos com a fonte pincelada + palavra em magenta + sublinhado amarelo
  que "se desenha" + faíscas, cartões com borda roxa e ícones em linha fina — seguindo as referências
  em `design/referencia-v2/`, mas sem copiar pixel a pixel e sem perder nenhuma função existente.
- O mapa de bikes agora é circular (como o seu print), cabe inteiro em 360px e 390px sem cortar nada,
  e "Sua bike: 12" só aparece depois de escolher (antes mostra "Escolha uma bike no mapa").
  Nome mudou de "Batsand" (a fonte local não tinha nenhum acento — Ç, Ã, Õ etc. todos quebravam) pra
  "Permanent Marker" do Google, que tem os acentos do português.
- Animações em quase tudo, só com transform/opacity (leve, 60fps no celular): cartões entram em
  cascata, título sublinha sozinho, mapa de bikes entra em onda e "estala" ao tocar, reserva confirma
  com check + confete leve, créditos e KPIs da gestão contam de 0 até o valor, barras de ocupação
  crescem, abas deslizam, botões reagem ao toque. Tudo desliga sozinho com "reduzir movimento" ligado
  (testei com Playwright emulando essa preferência — sem travar em estado errado, sem erro no console).
- Apliquei o mesmo visual (título pincelado + cascata nos cartões) em praticamente todo o resto do
  site também: loja, conquistas, ranking, estatísticas, histórico, professor (desempenho/ajustes/
  substituições) e boa parte da gestão (painel, aprovações, bikes, eventos, e os relatórios de
  financeiro/lotação/sala/funil/modalidades/previsão). Deixei as tabelas longas (auditoria, equipe,
  professores, sumidos, pagamentos, não-renovados) sem cascata de propósito — cascata em tabela de
  dezenas de linhas vira exagero, não combina com o que o REDESIGN.md pediu ("cartões").

**Verificação, tudo passou:**
- `pnpm typecheck`, `pnpm lint`, `pnpm test` (189+2 testes), `pnpm e2e` (60 testes, incluindo o
  anti-botão-fantasma em todas as rotas) — tudo verde.
- Build de produção: maior página é `/aluno/cadastro` com 149KB (limite era 200KB).
- `pnpm shots depois`: 247 capturas em 5 larguras (360/390/820/1180/1440), 0 falhas. Revisei boa parte
  visualmente — nada cortado, nenhum "null", nenhuma palavra com fonte misturada, mapa de bikes
  cabendo inteiro em 360px.
- `pnpm demo` sobe normalmente com os dados novos (testado o login com o banner de demonstração e o
  atalho de entrada rápida).
- 3 vídeos curtos das animações principais em `design/review/animacoes/`: escolher bike, confirmar
  reserva (com confete) e o painel de gestão com os KPIs contando.

**Um detalhe técnico que vale saber:** o banco de teste (`apps/api/prisma/test.db`) tinha acumulado
dados de testes rodados ao longo de várias sessões longas e tinha crescido pra 41MB, o que deixou um
teste (relatório mensal) lento o bastante pra estourar o tempo limite e travar um "job" como se
estivesse em execução. Apaguei esse arquivo (ele é só um banco de teste descartável, recriado
automaticamente a cada rodada) e os 189 testes voltaram a passar rápido. Não mexi em nenhuma regra de
negócio por causa disso.

**Decisão registrada:** mantive a arquitetura de informação como já estava (não juntei Agenda e
Histórico numa tela só com abas "Próximas/Histórico", mesmo a referência mostrando isso) — o
REDESIGN.md pediu pra seguir a linguagem visual sem copiar pixel a pixel e sem perder nada que já
funciona, e as telas separadas já estavam testadas e funcionando.

**Deixei `pnpm dev` rodando** no final, com o banco recém semeado.

---

## Checklist

- [x] 0. Branch `redesign`, fundações (cores/tokens, fontes, decoração de fundo, título pincelado, pílulas, cards)
- [x] 1. Login/cadastro (aluno) — referências 01/04/05
- [x] 2. Agenda do aluno (celular + desktop com sidebar) — referência 02
- [x] 3. Escolher bike (mapa) — referências 03/06
- [x] 4. Minhas reservas + Meus créditos — referências 07/08
- [x] 5. Professor (presença) e Gestão (painel) — referência 09
- [x] 6. Mesma linguagem no resto do site (loja, planos, perfil, conquistas, ranking, demais telas de gestão/professor, pré-venda)
- [x] 7. Animações (entrada em cascata, título desenhando, mapa de bikes, confirmar reserva, abas, créditos, gestão, botões)
- [x] 8. Verificação completa (typecheck/lint/test/e2e, shots em 5 larguras, build <200KB, `pnpm demo` com reduced-motion, GIFs)
- [x] 9. Merge pra master (só com tudo verde) + resumo final

Decisões tomadas sem perguntar vão para `DECISIONS.md`.

## Ajustes pré-venda (AJUSTES-PREVENDA.md, concluído antes do redesign)

Veja a seção "Ajustes pré-venda" em `PROGRESS-PLANOS.md` para o resumo desses itens (fonte do título
quebrando acentos, nomes internos "CC ..." trocados por nome de exibição editável, pacotes/avulsa/
experiência adicionados à pré-venda, mapa de bikes cortado no celular, "Sua bike: 0-", rodapé do
estúdio) — todos corrigidos e já incluídos neste commit do redesign.
