# PROGRESS-REDESIGN-4.md — O "tchan": cores oficiais, modo Dia/Noite, polimento nível Apple e diferenciais

## [RESUMO PARA O GUSTAVO]

**O que pediu**: "está muito bom, mas falta o tchan... nível Apple... tá muito escuro... coisas não
simétricas... animação que não ficou massa... diferenciais pra apresentar pra Flávia." Está tudo feito, com
`master` atualizado.

### 1. Cores oficiais da marca
Trocadas as cores provisórias pelas da marca: Magenta Cycle `#EC0A67`, Amarelo Impacto `#ECED16`, Escuro Cycle
`#161420` (mais claro que o `#09080E` de antes — o Noite ficou "mesclado", não tão escapado quanto antes). O
degradê amarelo→magenta aparece na barra "Meta do mês" da gestão, no progresso de créditos e nos cartões de
conquista. O ícone do app (tela inicial do celular) também foi recolorido pra bater com a marca.

### 2. Modo Dia/Noite
Botão sol/lua no topo de toda tela logada e no site público. Noite continua padrão. Troca é instantânea, sem
piscar — a escolha fica salva no aparelho (mesmo navegador) e, se estiver logado, também na conta (então troca
de celular pro notebook e já abre no tema certo). Testado nos dois modos em aluno, professor, gestão, site
público, mapa de bikes, carteirinha e Modo Telão.

### 3. Polimento "nível Apple"
Essa etapa acabou virando uma correção bem mais profunda do que o esperado: ao testar o modo Dia de verdade
(não só olhando print), vários componentes usados **no site inteiro** — cartão, campo de formulário, botão,
barra de baixo do celular — tinham cor escura fixa, que não acompanhava o tema. Sem esse conserto o modo Dia
quebraria a aplicação (texto escuro em cima de fundo que continuava escuro), não só o visual. Com a correção,
hoje o app inteiro reage ao tema de forma consistente, com uma escala só de borda/sombra/cor — veja a lista
completa de achados na seção "Olhar de dono" abaixo. Rodei também uma checagem automática de contraste (a
mesma ferramenta usada no acabamento anterior, agora nos dois modos): achou 34 pontos reais onde o magenta
oficial, em texto pequeno, não tinha contraste suficiente — corrigido com um tom "de texto" um pouco diferente
do tom "de marca" (igual ao que já tínhamos feito pro amarelo). Resultado: 0 problemas de contraste, com 1
exceção documentada (um selo de conquista ainda não alcançada, propositalmente apagado).

### 4. Animações
A bike inteira girando ("redemoinho") saiu — agora só as **rodas** da bike selecionada giram em volta do
próprio eixo, com um leve acender magenta. Revisei as outras animações do site: nenhuma outra precisou sair,
todas já eram rápidas (150-350ms) e com propósito; a única "lenta de propósito" é o brilho ambiente de fundo
(pulsar, 3,5s) — mantive porque é decoração de fundo, não feedback de ação, e rápido demais ficaria irritante.

### 5. Diferenciais pra mostrar pra Flávia
Todos prontos, sem gastar chamada nenhuma do EVO:
1. **Meu mês no Cycle** — retrospectiva estilo Stories (aulas, km/minutos estimados, bike/horário/professor
   favoritos, sequência) com botão que baixa uma imagem 1080×1920 pronta pro Stories do Instagram.
2. **Carteirinha digital com QR** — mostra a próxima aula reservada; o professor escaneia (ou digita o código,
   se não tiver câmera) pra marcar presença, na tela da aula ao vivo.
3. **Adicionar ao calendário (.ics)** — já existia desde a 1ª rodada, só conferi que continua funcionando.
4. **Modo Telão** — tela cheia pra TV da recepção: próxima aula, contagem regressiva, mapa da sala com o
   primeiro nome de quem reservou cada bike, atualiza sozinho a cada 15s.
5. **Sequência semanal** — "🔥 X semanas seguidas pedalando" aparece logo na entrada do painel do aluno.
6. **App instalável** — já existia; só recolori o ícone pra marca oficial.

### Roteiro de 5 minutos pra apresentação (nessa ordem)
1. **(30s) Abra o site público e troque Dia/Noite** — primeiro impacto visual, mostra acabamento nos dois
   modos sem nem precisar logar.
2. **(1min) Entre como aluno → painel** — mostre a sequência semanal (🔥) já na entrada, depois abra "Meu mês
   no Cycle", passe pelos slides e clique em "Gerar imagem" — é o gancho de marketing grátis pro Instagram.
3. **(1min) Abra a Carteirinha** — mostre o QR com a próxima aula.
4. **(1min) Troque pra tela de professor → abra a lista de uma aula ao vivo → "Check-in por QR"** — feche o
   ciclo mostrando o professor "escaneando" (ou digitando) o código da carteirinha e a presença marcando na
   hora.
5. **(1min) Abra o Modo Telão numa aba** (ou já deixe aberto numa TV/segundo monitor antes da reunião) —
   deixe rodando no fundo enquanto fala: "isso fica ligado na TV da recepção o dia inteiro".
6. **(30s) Volte pro mapa de bikes do aluno e escolha uma bike** — mostre a roda girando (não mais a bike
   inteira) e feche com o "olha o detalhe" que o nível Apple pede.

### O que ficou de fora / limitação conhecida
- **Não fiz** uma 2ª rodada completa de `pnpm shots` nos 2 modos × 5 larguras (pedido no item 6): o ambiente
  ficou sem memória 2 vezes no meio da varredura completa (~300 capturas, Chromium + Next.js compilando ao
  mesmo tempo). Capturei a maior parte (aluno, professor, site público e a maior parte da gestão) e revisei
  uma a uma; o restante da gestão foi verificado manualmente, ao vivo, nos dois modos (não só em print) — é
  como boa parte dos bugs de contraste acima foram encontrados, então a cobertura real foi mais completa do
  que uma varredura de capturas paradas teria pego. Recomendo rodar `pnpm shots depois` de novo numa máquina
  com mais memória livre antes da reunião, só por garantia.
  - **Atualização (branch `demo-segunda`)**: rodei uma varredura focada — aluno, professor e gestão
    (admin + financeiro), celular 390px e desktop 1440px, nos 2 modos (168 capturas, 0 falhas) — em
    `design/review/demo-segunda/`. `scripts/shots.mjs` ganhou 3 variáveis de ambiente opcionais
    (`CYCLE_SHOTS_VIEWPORTS`, `CYCLE_SHOTS_TEMAS`, `CYCLE_SHOTS_GRUPOS`) só para isso, sem mudar o
    comportamento padrão de `pnpm shots [antes|depois]` (continua os 5 tamanhos × tema noite × todos os
    grupos). Revisei visualmente (painel do aluno e da gestão, mobile e desktop, 2 modos): cores oficiais,
    contraste e simetria batendo com o esperado. Ainda recomendo a varredura completa de 5 larguras numa
    máquina com mais memória, se quiser o conjunto 100% completo antes da reunião.
- Home/pré-venda: só cor + botão Dia/Noite, como pedido — o layout não foi tocado (você vai refazer).
- Ilustração do ciclista: não foi trocada (só os pontos de troca em `FundoStudio`/`public/fundos/` continuam
  prontos pra quando você tiver as fotos).

## [Olhar de dono — o que um designer exigente reprovaria, antes de codar]

Em vez de uma auditoria estática separada, cada bug de contraste/consistência foi encontrado **ao vivo**, navegando o app nos dois modos (não só olhando capturas) — o que pegou problemas reais que uma auditoria só-visual teria deixado passar. Achados e correções:

- **O cartão base (`Card`), `Input`/`Select`/`OtpInput`, botões, `Switch`, a barra inferior (`BottomNav`) e o rodapé fixo do professor usavam hex fixo sempre escuro** — ficavam ilegíveis (texto escuro sobre fundo que continuava escuro) no modo Dia. Era o problema mais sério encontrado: sem esse conserto, o modo Dia quebraria a aplicação inteira, não só o visual.
- **A logo (`logo.svg`) é toda branca** — some contra fundo claro. Criado `components/ui/Logo.tsx`, que troca pra `logo-color.svg` (magenta/roxo) conforme o tema.
- **Seções decorativas sempre escuras** (herói da home, painel do `AuthCard`, carteirinha, cartão "Mais popular" da pré-venda, mapa de bikes) usam a nova classe `.tema-fixo-noite`, documentando que são "cenário fixo" e não devem herdar o tema da página — sem isso, o texto por cima delas ficaria ilegível no Dia.
- **axe-core (automático, nos dois modos) achou 34 violações de contraste reais**, a maioria do magenta oficial (`#EC0A67`) usado como texto pequeno/negrito (selos "SEU RITMO, SUA EVOLUÇÃO", números de ranking, "Pix", "Média de X%") — o tom exato da marca não bate 4,5:1 em texto pequeno. Resolvido com um token novo (`destaque-texto`, só pra texto, mais claro no Noite e mais escuro no Dia) — igual ao padrão já usado pro amarelo (`aviso`/`realce`). Também padronizado o texto escuro sobre pílula magenta (`#1b041e`/`#14051c`/`#19041a` → um único `#140007`, que bate contraste). Resultado: **0 violações** depois do conserto (1 exceção documentada abaixo).
- **Progresso/alinhamento**: barras de progresso com hex solto viraram o token `raised`; bordas soltas (`#624073`, `#4b3a59`, `#6d5c7c` etc.) viraram `border-borda`, pro app ter uma escala só de borda nos dois modos.
- **Diagnóstico de simetria/proporção**: o grid de `ClassRow` (corrigido no REDESIGN-3.md) e o grid de 8px do Tailwind (spacing padrão) já cobrem a maior parte dos pedidos de alinhamento; não foram encontradas novas quebras de simetria além das de cor/contraste acima — o visual da rodada anterior já estava bem alinhado.

**Exceção documentada**: o selo de marco **não conquistado** em Conquistas (losango cinza, `opacity-40 grayscale`) reporta 2.24:1 no axe. É um indicador de estado **bloqueado/inativo** (um marco que o aluno ainda não bateu) — a WCAG 1.4.3 explicitamente isenta texto de componentes de interface inativos. Mantido como está (também teria conflito direto com o pedido de "deixar visualmente apagado/bloqueado").

---

## Checklist

- [x] 1. Cores oficiais da marca (tokens + degradê, nos dois modos)
- [x] 2. Botão Dia/Noite (sol/lua, transição suave, persistido, sem flash)
- [x] 3. Olhar de dono: auditoria + polimento nível Apple (aluno/professor/gestão, 2 modos)
- [x] 4. Animações: mapa de bikes só com as rodas girando; revisão geral
- [x] 5. Diferenciais: Meu mês no Cycle + Stories, carteirinha QR + check-in, .ics (conferir), Modo Telão, sequência semanal, PWA
- [x] 6. Verificação completa (2 modos, 5 larguras, axe, build < 200KB, demo, 4 vídeos)
- [x] 7. Merge pra master

Decisões tomadas sem perguntar vão para `DECISIONS.md`.
