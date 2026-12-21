# Progresso — Rodada de front-end (design)

Leia `FRONTEND.md` para o escopo completo. Esta rodada é só visual/experiência: aplicar a
identidade aprovada em `design/` no `apps/web`, sem mexer na API nem criar funcionalidade nova.

## Fases

- [x] 1. Copiar o design para `design/`, ler BRIEF, LEIA-ME, guia e pranchas. Ajuste do 2FA no terminal (item 6).
- [x] 2. Tokens, fontes, assets e componentes base.
- [x] 3. AppShell (BottomNav, Sidebar), página inicial, aula experimental, login, 2FA e esqueci a senha (prancha 01).
- [x] 4. Aluno: início, agenda, mapa da sala e reservas (prancha 02).
- [x] 5. Aluno: loja, checkout, planos e histórico (prancha 03).
- [x] 6. Aluno: estatísticas, conquistas, ranking, pontos, indicação, avaliação física e treinos (prancha 04).
- [x] 7. Professor completo (prancha 05).
- [x] 8. Gestão: painel, lotação e mapa de uso da sala (prancha 06).
- [x] 9. Gestão: financeiro, pagamentos, sumidos e funil (prancha 07).
- [x] 10. Gestão: desempenho, modalidades, bikes, cupons e eventos (prancha 08).
- [x] 11. Gestão: aprovações, disparo de e-mail, configurações, equipe, auditoria e Dev (prancha 09).
- [x] 12. Revisão responsiva (prancha 10): 390×844 e 1440×900 com Playwright, prints em `design/review/`, build final.

## Notas de progresso

### Fase 1 — concluída
- `design/` copiado (sem `.git` do protótipo): guia visual, 10 pranchas, pacote `cycle-club-frontend`
  (BRIEF, LEIA-ME, `dist/` com `styles.css`/`app.js`/`admin.js`/`interactions.js`/assets) e
  `design/marca` (já estava presente).
- Lidos por completo: `BRIEF-PARA-IMPLEMENTACAO.txt`, `LEIA-ME.txt`, as 10 pranchas, o guia visual
  e os 4 arquivos do protótipo (`index.html`, `app.js`, `admin.js`, `styles.css`).
- Decisões de divergência registradas em `DECISIONS.md` (seção "Front-end"): guia visual vs.
  paleta dark do BRIEF/LEIA-ME; navegação inferior do aluno (5 itens fixos); perfil do aluno como
  agregador; gestão sem bottom-nav no mobile (sidebar off-canvas).
- Pendente nesta fase: aplicar o item 6 (imprimir 2FA no terminal da API em dev) — feito junto com
  a fase 2 para não duplicar commit de uma linha.

### Fase 2 — concluída
- **Logo**: `design/marca/Logo/logo.svg` (vetor oficial, colorido) recortado (viewBox ajustado à
  arte, sem a margem de página A4 do CorelDraw) e copiado para `apps/web/public/logo-color.svg`;
  uma segunda versão com todos os `fill` trocados para `#FAF8FF` foi gerada em
  `apps/web/public/logo.svg` — é a usada em toda a interface (fundo sempre escuro), replicando em
  vetor a "versão clara sobre fundo escuro" que o item 2.4 pede (confirmada visualmente contra
  `design/marca/Logo/Marca 3.png`, que é a mesma arte em monocromático claro). Ver DECISIONS.md.
- **Fontes**: `Montserrat-Regular.ttf`, `Montserrat-Bold.ttf` e `Batsand.ttf` copiadas de
  `design/marca/Fontes` (idênticas às de `dist/assets`) para `apps/web/public/fonts/`, carregadas
  via `next/font/local` em `apps/web/lib/fonts.ts` e aplicadas em `app/layout.tsx`
  (`font-sans` = Montserrat, `font-display` = Batsand, só para chamadas curtas).
- **Fotos**: `cycling.png` e `strength.png` copiadas de `dist/assets` para `apps/web/public/images/`.
- **Tokens**: `tailwind.config.ts` manteve os MESMOS nomes de token da paleta provisória (`base`,
  `base-elevated`, `destaque`, `texto`, `texto-suave`, `borda`, `perigo`, `sucesso`, `aviso`) —
  só os valores de cor mudaram para a paleta aprovada — porque 37 das 48 páginas usavam essas
  classes Tailwind diretamente (não só via componentes); renomear teria exigido editar quase toda
  página sem nenhum ganho visual. Dois tokens novos sem equivalente anterior: `raised` (`#1C1529`)
  e `roxo` (`#1E0048`).
- **Dependências novas**: `lucide-react` (ícones de linha) e `recharts` (gráficos) em `apps/web`.
- **Componentes base reescritos, mesma API (mesmas props)**: `Button`, `Card`/`CardTitle`/`StatTile`,
  `Field`/`Input`/`Textarea`/`Select`, `PageHeader` (ganhou `eyebrow?` opcional), `Spinner`/
  `EmptyState`/`ErrorState`/`Badge`/`Alert`, `Modal`, `ConfirmDialog`.
- **Componentes novos** (pedidos pelo BRIEF): `StatusBadge` (infere o tom pelo texto do status em
  português), `Avatar`, `MetricCard`, `ClassCard`, `BikeGrid`/`BikeGridLegend` (20 bikes, 4x5,
  estados livre/ocupada/manutenção/minha/favorita, e um modo `usage` para o mapa de uso da sala da
  gestão), `Chart` (recharts, barra ou linha/área), `DataTable`/`DataRow`/`DataCell`.
- `Sidebar` e `BottomNav` ficam para a Fase 3, junto com o `AppShell` que os usa.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm --filter @cycle-club/web build` — todos
  passando (81 testes, build gera as 45 rotas existentes sem erro).

### Fase 3 — concluída
- **`AppShell` novo** (`components/layout/AppShell.tsx`): sidebar fixa no desktop (`lg:pl-[238px]`),
  gaveta off-canvas no celular (aberta pelo botão de menu na topbar, fecha ao navegar ou tocar no
  fundo), topbar com logo/função/avatar, e `BottomNav` opcional (só aluno e professor — gestão não
  tem, ver DECISIONS.md). `Sidebar` e `BottomNav` viraram componentes próprios em `components/layout/`.
  API nova: `AppShell({ role, navGroups, bottomNavItems?, children })`, com `navGroups` agrupados
  (rótulo + itens com ícone `lucide-react`) — os três layouts (`aluno`, `professor`, `gestao`) foram
  reescritos para montar esses grupos a partir das rotas reais já existentes.
- **Navegação pública**: `PublicNav` (logo + links de perfil + CTA "Agendar aula experimental") e
  `PublicFooter`, reaproveitados pela página inicial, aula experimental e `AuthCard`.
- **`AuthCard` refeito** com o layout de duas colunas da prancha 01 (arte com foto da marca à
  esquerda no desktop, formulário à direita) — usado por login e "esqueci a senha" dos três perfis
  sem precisar editar essas páginas (só o componente mudou).
- **Página inicial** (`app/page.tsx`) refeita como landing com hero (foto `cycling.png`, título em
  Batsand, CTA) e os 3 cartões de acesso por perfil.
- **Aula experimental** (`app/experimental/page.tsx`) com o mesmo `PublicNav`/`PublicFooter` e
  cartões no novo visual — lógica/rotas da API inalteradas.
- **2FA com `OtpInput`** (`components/ui/OtpInput.tsx`): 6 caixas separadas com auto-avanço,
  backspace para voltar e colar o código inteiro — troca puramente visual/UX sobre o mesmo estado
  (`codigo: string`) que já existia em `LoginFlow`, sem mudar nenhuma chamada de API.
- **Dois bugs reais encontrados e corrigidos nesta fase** (detalhes em DECISIONS.md): (1) login
  ficava travado para sempre numa sessão nova, porque a própria página de login estava protegida
  pelo `RoleGuard` que ela deveria preceder — afeta os três perfis desde a Fase 11; (2) imagem de
  fundo com `z-index` negativo ficava invisível por falta de `isolate` no contêiner (contexto de
  empilhamento). Ambos confirmados corrigidos testando o fluxo completo (login + 2FA impresso no
  terminal + chegada na área logada) nos três perfis pelo navegador.
- Validado visualmente no navegador (`pnpm --filter @cycle-club/api dev` + `pnpm --filter
  @cycle-club/web dev`) nos três fluxos de login completos (aluno, professor, gestão) com os
  logins de teste do README.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm --filter @cycle-club/web build` — todos
  passando (81 testes).

### Fase 4 — concluída
- **`app/aluno/page.tsx` (Agenda) refeita**: tira de 7 dias navegável por semana (`date-fns` +
  `date-fns-tz` já eram dependências), chips de modalidade, grade de `ClassCard` — mesma rota e
  mesma API (`GET /aluno/agenda`), só a apresentação mudou.
- **`app/aluno/agenda/[sessionId]/page.tsx` (mapa da sala) refeita** com `BikeGrid`/`BikeGridLegend`:
  20 bikes em 4 fileiras de 5, estados livre/ocupada/manutenção/minha/favorita exatamente como a
  prancha 02. Toda a lógica (reservar, cancelar, lista de espera, repetir reserva, trazer amigo,
  .ics) ficou intacta — só a grade de botões virou o componente novo.
- **`app/aluno/historico/page.tsx` ("Minhas reservas") com `StatusBadge`** (cor e ícone inferidos
  pelo texto do status) no lugar do `Badge` com mapa de tom manual.
- Confirmado no navegador logado como aluno (`pedro.teste@cycleclub.com.br`): agenda com os dias e
  modalidades corretos, mapa da sala com bike 13 em manutenção e bikes ocupadas certas, erro de
  negócio reaproveitado sem mudança ("Essa aula já começou"), modal "Trazer um amigo" no visual
  novo, e "Minhas reservas" com status corretos (Presente/Falta/Avaliada).
- **Nota de ambiente**: o servidor de desenvolvimento do Next (`next dev`) ficou instável depois de
  dezenas de edições ao vivo nesta sessão (chunks `main-app.js`/`app-pages-internals.js` passaram a
  responder 404, o que impedia a hidratação e fazia os formulários parecerem "resetar sozinhos").
  Resolvido apagando `apps/web/.next` e reiniciando `pnpm --filter @cycle-club/web dev` — não é um
  bug do código, só cache de dev corrompido por volume de HMR; registrado aqui para não confundir
  com regressão caso aconteça de novo nas próximas fases.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm --filter @cycle-club/web build` — todos
  passando (81 testes).

### Interrupção no meio da Fase 5 — login parecia quebrado no navegador, corrigido
- **Causa raiz (uma frase):** eu havia rodado `pnpm --filter @cycle-club/web build` (produção)
  várias vezes com `next dev` ligado na mesma pasta `apps/web/.next`, e isso corrompe o servidor de
  dev (chunks como `main-app.js`/`app-pages-internals.js` passam a 404, até `Cannot find module
  './2106.js'`) — sem o JavaScript da página carregar, o formulário de login parecia "resetar
  sozinho" e nenhum dos 3 perfis conseguia entrar; não era um bug do código da Fase 3.
- Corrigido com os passos pedidos pelo usuário: matei os processos node nas portas 3000/3333,
  apaguei `apps/web/.next`, confirmei os usuários do seed no banco (`pedro.teste`, `ana.professora`,
  `carla.admin`, `bruno.financeiro` — todos presentes), subi tudo com `pnpm dev` (script da raiz,
  roda API e web em paralelo) e testei de verdade os 4 logins do README **direto na API** (`curl`:
  `POST /auth/.../login` → código 2FA lido do log → `POST /auth/verificar-2fa` → `GET /auth/me`),
  os 4 com sucesso. Confirmei também que `apps/web/lib/api.ts` aponta para
  `http://localhost:3333` (sem `.env` sobrescrevendo) e por fim repeti o login pelo navegador
  (aluno) com sucesso, incluindo Loja → Carrinho → Pix → Meus planos.
- **Regra nova, válida daqui para frente**: nunca rodar `pnpm --filter @cycle-club/web build`
  enquanto `pnpm --filter @cycle-club/web dev` (ou `pnpm dev` da raiz) estiver no ar. `typecheck`,
  `lint` e `test` não tocam `.next` e continuam seguros a qualquer momento; o `build` de
  verificação de cada fase só roda depois de derrubar os servidores de dev — e se algum build rodar
  por engano com o dev ligado, apagar `apps/web/.next` e reiniciar o dev antes de continuar.

### Fase 5 — concluída
- **`app/aluno/loja/page.tsx` refeita**: chips Pacotes/Planos/Eventos especiais (filtrando por
  `produto.tipo`), preço grande em destaque, card do plano mensal com borda rosa. Mesma rota/API
  (`GET /aluno/produtos`, `POST /aluno/carrinho/itens`).
- **`app/aluno/carrinho/page.tsx` ("Checkout") refeita** em duas colunas como a prancha 03:
  pagamento (chips Pix/Cartão, QR do Pix com `next/image unoptimized` — corrige também o aviso de
  lint de `<img>` cru) à esquerda, resumo da compra/cupom/total/"Pagar" à direita. Lógica de
  cupom/checkout/remover item inalterada.
- **`app/aluno/planos/page.tsx` ("Meus planos") refeita** com `StatusBadge` e a grade "Minha conta e
  evolução" (8 links com ícone para Histórico/Estatísticas/Conquistas/Ranking/Pontos/Indicação/
  Avaliação física/Treinos) — é a tela que a aba "Perfil" do rodapé abre, decisão já registrada na
  Fase 1.
- Sem progresso/barra percentual nos pacotes: a API de `/aluno/planos` não devolve o total de
  créditos do produto (só `creditosRestantes`), e mexer nisso está fora do escopo desta rodada
  (só visual, `packages/shared`/API intocados fora do item 6) — registrado aqui em vez de inventar
  um número.
- Confirmado no navegador logado como aluno: Loja com os 3 filtros e preços certos, fluxo completo
  Loja → Carrinho → "Pagar" com Pix → carrinho esvaziado após a compra, e Meus planos com o plano
  expirado da seed e a grade de 8 links funcionando.
- `pnpm typecheck && pnpm lint && pnpm --filter @cycle-club/shared test && pnpm --filter
  @cycle-club/api test` — todos passando (81 testes). `next build` **não** rodado desta vez com o
  dev ligado (regra nova acima); roda no próximo corte de fase, com os servidores de dev parados.

### Fase 6 — concluída
- **`app/aluno/estatisticas/page.tsx`**: `MetricCard`s com ícone no lugar do `StatTile` genérico,
  gráfico de barras real (`Chart`, recharts) no lugar das `<div>` manuais, cartão "Seus favoritos".
- **`app/aluno/conquistas/page.tsx`**: hero "Sua próxima conquista" com barra de progresso (calculada
  a partir do primeiro marco não conquistado), grade de medalhas em losango (conquistada/bloqueada),
  cartão de sequência de semanas.
- **`app/aluno/ranking/page.tsx`**: pódio top-3 com coroa no 1º lugar, lista do 4º em diante, e um
  novo componente `Switch` (`components/ui/Switch.tsx`, reaproveitável nas automações da gestão na
  Fase 11) para "Aparecer no ranking" no lugar dos dois botões.
- **`app/aluno/pontos/page.tsx`**: saldo em destaque (fundo radial) e card de resgate — sem inventar
  múltiplos valores de cupom fixos como a prancha mostra, porque a API só tem um resgate único.
- **`app/aluno/indicacao/page.tsx`**: código em caixa tracejada, campo de link somente leitura,
  lista de indicações com `StatusBadge`.
- **`app/aluno/avaliacao-fisica/page.tsx`** e **`app/aluno/treinos/page.tsx`**: cartões com rótulo/
  valor em vez da tabela HTML crua; treinos com exercícios numerados (círculo com o índice).
- Confirmado no navegador logado como aluno: estatísticas com gráfico de barras real, conquistas
  com a barra de progresso e medalhas certas, ranking com pódio/coroa/troca de preferência, pontos,
  indicação (código e link reais gerados pela API), avaliação física e treinos (estados vazios
  corretos, pois o aluno de teste não tem esses dados no seed).
- **Nota**: um teste de API pré-existente (`checkout.service.test.ts`, compra de evento especial) é
  instável por colisão aleatória de id — não é causado por esta rodada (só front-end) nem corrigido
  aqui; ver DECISIONS.md.
- `pnpm typecheck && pnpm lint` (web) e `pnpm --filter @cycle-club/shared test` +
  `pnpm --filter @cycle-club/api test` passando (81/81 ao repetir o arquivo isolado) — `next build`
  não rodado ainda desta vez (dev continua ligado; fica para o próximo corte de fases, com os
  servidores de dev parados antes).

### Fase 7 — concluída
- **`app/professor/page.tsx` (Minhas turmas)**: cartões com borda rosa à esquerda, badge de
  "Substituição" quando aplicável.
- **`app/professor/turmas/[sessionId]/page.tsx` (Lista da aula ao vivo + Tema e playlist)**: linhas
  de roster com `Avatar`, badges de Novato/Aniversário/Marco, e botões de presença/falta como ícones
  (✓/✗) com estado marcado em vez de dois botões de texto cheios — card de tema/playlist com ícone
  de música. Corrigido durante a verificação visual: um `<Card>` vazio aparecia quando não havia
  alunos reservados (agora só renderiza quando `alunos.length > 0`).
- **`app/professor/ajustes/page.tsx`** e **`app/professor/substituicoes/page.tsx`**: `StatusBadge`
  no lugar do `Badge` com mapa de tom manual (status "PENDENTE"/"APROVADO"/"REJEITADO" convertidos
  para os rótulos em português "Aguardando"/"Aprovado"/"Recusado").
- **`app/professor/desempenho/page.tsx`**: `MetricCard` (lotação média, nota das aulas) + dois
  `Chart` (lotação por mês em barra, nota média em linha) no lugar das linhas de texto cruas.
- **Decisão**: "Pedidos" permanece como duas páginas/itens de navegação separados (Ajustes de
  horário, Substituições) em vez de uma única tela com abas como a prancha 05 mostra — as duas já
  existem como rotas distintas funcionando (`/professor/ajustes`, `/professor/substituicoes`);
  fundir em uma tela com abas seria uma mudança estrutural além do visual, fora do pedido desta
  rodada.
- Confirmado no navegador logado como professor (`ana.professora@cycleclub.com.br`): Minhas turmas,
  lista da aula (vazia neste caso no seed, estado vazio correto), tema/playlist, Meu desempenho com
  os dois gráficos reais de 12 meses, e Ajustes de horário com o formulário e "Meus pedidos".
- `pnpm typecheck && pnpm lint` (web) e `pnpm --filter @cycle-club/shared test` +
  `pnpm --filter @cycle-club/api test` passando (81/81). `next build` segue pendente para o próximo
  corte com os servidores de dev parados.

### Fase 8 — concluída
- **`components/reports/ExportButton.tsx`**: ganhou o ícone de planilha (`FileSpreadsheet`) — muda
  automaticamente nos 10 relatórios que o usam.
- **`app/gestao/page.tsx` (Painel)**: 5 `MetricCard` com ícone, e "Precisam da sua atenção" como
  lista de alertas clicáveis (cada um linka para o relatório correspondente: lotação, pagamentos,
  sumidos) em vez de `Alert`s estáticos.
- **`app/gestao/relatorios/lotacao/page.tsx`**: mapa de calor real (dias da semana × horários,
  pivotado a partir da lista plana que a API devolve), com a mesma escala de cor do protótipo
  (roxo → rosa → amarelo), `MetricCard`s de maior/menor ocupação e período, e listas "por
  modalidade"/"por professor" com visual mais limpo.
- **`app/gestao/relatorios/sala/page.tsx`**: `BikeGrid` em modo `usage` (percentual relativo à bike
  mais escolhida no período) no lugar das barras de progresso, com `MetricCard`s de bike mais usada
  e total de escolhas.
- Confirmado no navegador logado como gestão (admin): painel com os 5 KPIs e alertas corretos
  (7 aulas vazias, 15 pagamentos em aberto, 22 sumidos — todos linkando para seus relatórios),
  relatório de lotação com o mapa de calor completo (7 dias × 8 horários) e os KPIs/listas certos, e
  mapa de uso da sala com as 20 bikes coloridas por uso relativo (bikes 01 e 20 no máximo, bike 13
  sem dado real no período — aparece no estado padrão "livre", corretamente, sem inventar um 0%).
- `pnpm typecheck && pnpm lint` (web) e `pnpm --filter @cycle-club/shared test` +
  `pnpm --filter @cycle-club/api test` passando (81/81). `next build` ainda pendente (dev
  continua ligado nesta sessão).

### Fase 9 — concluída
- **`app/gestao/relatorios/financeiro/page.tsx`**: `MetricCard`s (receita, vendas, % Pix, % cartão),
  `Chart` de linha para receita por mês, e um donut (`conic-gradient`) para forma de pagamento no
  lugar das listas de texto cru.
- **`app/gestao/relatorios/pagamentos/page.tsx`**: combina `pagos`+`inadimplentes` num único
  `DataTable`, com chips de filtro (Todos/Pagos/Pendentes/Em atraso, com contagem) e o total em
  aberto como `MetricCard` — tudo client-side, sem nova chamada de API.
- **`app/gestao/relatorios/sumidos/page.tsx`**: chips 15/30 dias no lugar do `Select`, `DataTable`
  com o botão "Enviar cupom de volta". **Bug real, pré-existente, corrigido**: quando a API devolve
  `diasSemAula: null` (aluno que nunca teve aula), a tela mostrava literalmente o texto "null dias"
  — o código só tratava o sentinela `Infinity`, nunca `null`. Corrigido no front (checagem `== null`
  adicionada); não exigiu tocar a API.
- **`app/gestao/relatorios/funil/page.tsx`**: `MetricCard`s (agendamentos, % comparecimento, %
  conversão, novos clientes) + funil com barras decrescentes coloridas (gradiente roxo→rosa) no
  lugar das barras de progresso simples.
- **`app/gestao/relatorios/previsao/page.tsx`** e **`app/gestao/relatorios/nao-renovados/page.tsx`**
  (mesmo grupo "Negócio" da barra lateral): `MetricCard`s e `DataTable`/`StatusBadge` no lugar de
  `Card`s/texto cru — não estavam no mapa de telas do BRIEF, mas ganham o mesmo tratamento visual
  (FRONTEND.md item 3.4: telas fora do protótipo recebem o mesmo visual).
- Confirmado no navegador logado como gestão: financeiro (donut e gráfico corretos para os dados do
  seed, 100% cartão), pagamentos e inadimplentes (15 registros, filtros com contagem certa), alunos
  sumidos (bug do "null dias" confirmado corrigido na tela), e funil da aula experimental.
- `pnpm typecheck && pnpm lint` (web) e `pnpm --filter @cycle-club/shared test` +
  `pnpm --filter @cycle-club/api test` passando (81/81). `next build` segue pendente para o
  próximo corte com os servidores de dev parados.

### Fase 10 — concluída
- **`app/gestao/relatorios/professores/page.tsx`**: `DataTable` com `Avatar` por professor e nota
  com ícone de estrela, no lugar da lista de `Card`s.
- **`app/gestao/relatorios/modalidades/page.tsx`**: `Chart` de barra para lotação por modalidade +
  cartões com nota (estrela) abaixo.
- **`app/gestao/bikes/page.tsx`**: `MetricCard`s (total, disponíveis, em manutenção, sala) +
  `DataTable` (Bike/Status/Motivo/Ação) no lugar da grade de caixas — mais perto da prancha 08 e
  mais fácil de escanear com 20 linhas.
- **`app/gestao/cupons/page.tsx`** e **`app/gestao/eventos/page.tsx`**: mudaram de "lista + modal de
  criação" para layout de duas colunas com o formulário de criação sempre visível ao lado (como a
  prancha 08 mostra) — mesma API, mesmos campos, só a criação deixou de ser um `Modal` para virar
  um `Card` inline.
- Confirmado no navegador logado como gestão: desempenho dos professores (6 professores com nota),
  comparativo de modalidades (gráfico de barras), bikes (20 linhas, KPIs corretos), cupons (7 cupons
  reais do seed com os filtros ativo/inativo) e eventos especiais (formulário completo, vazio no
  seed).
- `pnpm typecheck && pnpm lint` (web) e `pnpm --filter @cycle-club/shared test` +
  `pnpm --filter @cycle-club/api test` passando (81/81). `next build` segue para o próximo corte
  com os servidores de dev parados.

### Fase 11 — concluída
- **`app/gestao/aprovacoes/page.tsx`**: cartões com `Avatar` do solicitante, eyebrow do tipo de
  pedido, `StatusBadge` "Aguardando", em duas colunas, no lugar da lista simples.
- **`app/gestao/email/page.tsx`**: pré-visualização real do e-mail (card claro `#faf8ff`/`#1e0048`,
  como a prancha 09) refletindo ao vivo o assunto/corpo digitados, e histórico de envios em
  `DataTable`.
- **`app/gestao/configuracoes/page.tsx`**: automações viraram `Switch` (no lugar de checkbox cru) —
  mesmo componente novo da Fase 6.
- **`app/gestao/equipe/page.tsx`**: duas `DataTable`s separadas (Professores / Gestão) + formulário
  "Adicionar membro" sempre visível ao lado (era modal).
- **`app/gestao/cupons/page.tsx`** e **`app/gestao/eventos/page.tsx`** (ambos já tratados na Fase 10)
  seguem o mesmo padrão de formulário inline usado aqui.
- **`app/gestao/auditoria/page.tsx`**: campo de busca client-side (por pessoa ou ação, sobre os
  dados já carregados — sem nova chamada de API) + `DataTable` com `Avatar` do responsável.
- **`app/gestao/dev/page.tsx`**: `StatusBadge` no lugar do `Badge` com mapa de tom manual, títulos
  de seção com ícone.
- Confirmado no navegador logado como gestão: aprovações (vazio, sem pedidos pendentes no momento),
  disparo de e-mail com a pré-visualização ao vivo, configurações com os 9 switches de automação,
  equipe (6 professores + 2 gestão do seed), auditoria mostrando os próprios logins de teste desta
  sessão (confirma que a auditoria registra entradas corretamente), e Dev com webhooks/jobs/caixa de
  e-mails.
- Com a Fase 11, todas as 39 telas do BRIEF e as telas extras (esqueci senha, Dev, auditoria) têm o
  visual aprovado aplicado. Falta só a Fase 12 (revisão responsiva + build final).
- `pnpm typecheck && pnpm lint` (web) e `pnpm --filter @cycle-club/shared test` +
  `pnpm --filter @cycle-club/api test` passando (81/81).

### Interrupção durante a Fase 12 — login quebrado no navegador após `next build` com o dev ligado
- **Causa raiz (uma frase):** rodei `next build` (produção) enquanto `next dev` continuava no ar
  sobre a mesma pasta `apps/web/.next`, corrompendo de novo o manifesto de módulos do dev
  (`Cannot find module './2106.js'`) e deixando o login sem reação nos três perfis.
- Corrigido com os 6 passos pedidos: matei os processos node nas portas 3000/3333, apaguei
  `apps/web/.next`, confirmei os 4 usuários do seed no banco, subi tudo com `pnpm dev` da raiz,
  testei de verdade o login + 2FA dos 4 usuários do README direto na API (`curl`) e confirmei que
  `apps/web/lib/api.ts` chama a URL certa (`http://localhost:3333`) — os 4 com sucesso — e por fim
  repeti o login pelo navegador nos três perfis.
- **Regra permanente daqui para frente**: nunca rodar `next build` com `next dev` ligado na mesma
  pasta. Sempre parar os servidores de dev antes de um build de verificação, apagar `.next` depois,
  e só então reiniciar o dev.

### Fase 12 — concluída
- **Varredura responsiva automatizada com Playwright** (script em
  `scratchpad/responsive-review.mjs`, fora do repo): login real pelas 3 contas de teste (aluno,
  professor, gestão do README), 2FA lido do log do servidor em dev (item 6 do FRONTEND.md), 48
  capturas de tela (`fullPage`) em `design/review/` cobrindo as 39 telas do BRIEF + extras —
  390×844 para aluno/professor (com verificação cruzada em 1440×900 nas telas-chave) e 1440×900
  para gestão (com verificação cruzada em 390×844 nas telas-chave) — com checagem programática de
  rolagem horizontal da página (`document.documentElement.scrollWidth` vs `clientWidth`) em cada
  print.
- **Dois bugs reais de rolagem horizontal encontrados e corrigidos** (violavam o item 2.5 do
  FRONTEND.md): `gestao-cupons` (390×844) e `gestao-equipe` (1440×900) — em ambos, um `DataTable`
  com `min-w-[640px]` dentro de uma coluna de `grid` sem `min-w-0` impedia o item do grid de
  encolher abaixo da largura mínima da tabela, empurrando a página inteira. Corrigido com
  `min-w-0` no item do grid que contém a(s) tabela(s) em `app/gestao/cupons/page.tsx` e
  `app/gestao/equipe/page.tsx`. Repetida a varredura completa depois: zero rolagem horizontal
  restante nas 48 combinações de página×viewport.
- **Falso positivo investigado e descartado**: o print `fullPage` de `professor-ajustes-390x844`
  parecia mostrar o rodapé de navegação sobrepondo o card vazio "Meus pedidos", mas é uma
  limitação conhecida do Playwright — um elemento `position: fixed` é desenhado só uma vez, na
  posição da janela visível, e não acompanha o resto de uma captura `fullPage` mais alta que a
  tela. Confirmado sem sobreposição real com um teste à parte (viewport normal, `boundingBox()`
  dos dois elementos após rolar até o fim). Documentado em `design/review/README.md`.
- **Tabelas largas que rolam na horizontal dentro do próprio cartão** (mapa de calor da lotação,
  relatórios com muitas colunas) em 390×844 são o comportamento esperado pelo item 2.5 do
  FRONTEND.md ("no celular as tabelas rolam na horizontal") — não é bug, só a página em si não
  pode rolar.
- Durante a verificação final desta fase, um `next build` rodado com o `next dev` ainda ligado
  corrompeu o dev e quebrou o login no navegador — ver a seção "Interrupção durante a Fase 12"
  logo acima para a causa raiz, a correção e a regra nova adotada a partir de agora.
- **Build final limpo, do zero, com os servidores de dev parados**: `pnpm typecheck` (sem erros),
  `pnpm lint` (sem avisos), `pnpm test` (81/81), `pnpm build` (build completo do monorepo,
  `✓ Compiled successfully`, 45/45 páginas estáticas geradas). `.next` apagado de novo depois do
  build, servidores de dev reiniciados do zero, e a página inicial conferida no navegador — tudo
  renderizando corretamente após o rebuild limpo.
- `playwright` adicionado como `devDependency` só em `apps/web` (usado apenas pelo script de
  revisão, não entra no bundle da aplicação).

## Resumo final

Com a Fase 12, as 12 fases do `FRONTEND.md` estão completas: as 39 telas do BRIEF e as telas extras
(esqueci senha, Dev, auditoria) usam a biblioteca de componentes compartilhada e a identidade visual
aprovada (paleta escura rosa/roxo/amarelo, Montserrat/Batsand), sem perder nenhuma funcionalidade,
rota ou botão existente — nenhuma regra de ouro violada. Quatro bugs reais pré-existentes ou
introduzidos durante esta rodada foram encontrados e corrigidos no caminho: o travamento do login
por `RoleGuard` nas três áreas, o texto literal "null dias" no relatório de alunos sumidos, e os
dois problemas de rolagem horizontal da Fase 12. Nenhuma mudança foi feita em `apps/api` ou
`packages/shared` além do item 6 (impressão do código 2FA no terminal em dev). Decisões de
divergência entre o protótipo/pranchas e a implementação final estão todas registradas em
`DECISIONS.md`. O teste instável `checkout.service.test.ts` (colisão aleatória de
`evoEmployeeId`) segue não corrigido — é pré-existente, fora do escopo visual desta rodada, e já
está listado como tarefa explícita no `REVIEW.md` para a próxima rodada.
