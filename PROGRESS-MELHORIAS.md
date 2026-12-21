# PROGRESS-MELHORIAS.md — Rodada grande de melhoria

> Rodando depois do `OPCAO-B.md` e do `SEGURANCA.md` (ambos concluídos). Objetivo: deixar o projeto
> melhor em tudo — mais rápido, mais fluido, mais bonito, arquitetura limpa, zero botão fantasma — mas
> leve. Segurança só por último, como regressão.

## [RESUMO PARA O GUSTAVO]

Oi, Gustavo! A rodada do `MELHORIAS.md` terminou — todas as 10 fases (0 a 9), nenhuma pulada. O
sistema continua fazendo exatamente tudo que já fazia (nenhuma funcionalidade removida ou trocada),
só que agora mais rápido, mais fluido, mais bonito por dentro e mais bem testado. O visual (cores,
fontes, logo) continua o mesmo de propósito — a ordem era melhorar por dentro, não redesenhar.

### O que ficou mais rápido e mais leve (números de verdade, medidos antes e depois)

- **Tela de estatísticas e de desempenho do professor**: tinham gráfico que puxava uma biblioteca
  inteira (~103 kB) direto no carregamento, mesmo quando o gráfico nem aparecia na tela sem rolar.
  Agora só carrega quando a pessoa realmente abre a tela: **197 kB → 94,7 kB** e **196 kB → 93,8 kB**.
  Financeiro e comparativo de modalidades (gestão) tiveram o mesmo problema e o mesmo conserto:
  **208 kB → 105 kB** e **207 kB → 104 kB**.
- **Todas as 49 telas do site agora pesam menos de 140 kB** pra carregar pela primeira vez (a maior
  é o cadastro, com várias etapas) — bem abaixo da meta de 200 kB. A maioria fica entre 92-111 kB.
- **Logo e imagens agora ficam guardadas no celular/computador por 1 ano** (cache correto, que não
  existia) — não precisa baixar de novo toda vez que alguém volta ao site.
- **API**: já estava rápida (todos os 16 endpoints mais usados respondem em menos de 11 milissegundos
  mesmo no pior caso) — não precisou de ajuste de performance, só de organização por dentro.

### O que ficou mais fluido (a sensação de usar o site)

- Toda tela que carrega dado agora mostra um **"esqueleto"** (blocos cinza pulsando no formato do
  conteúdo) em vez de tela em branco ou só uma rodinha girando.
- Toda ação importante (reservar, cancelar, comprar, marcar presença, criar cupom, etc.) agora
  mostra uma **confirmação flutuante** (toast) — antes, a confirmação ficava presa num aviso na
  tela que só sumia na próxima ação.
- **Bug real corrigido**: se uma ação confirmada (ex.: cancelar reserva) desse erro, a telinha de
  confirmação ficava travada na tela, sem fechar e sem avisar nada — corrigido pra sempre mostrar o
  erro e deixar tentar de novo.
- **Bug real corrigido, o mais sério encontrado nesta rodada**: 3 botões da gestão (aprovar/recusar
  ajuste de horário, aprovar/recusar substituição e — o mais grave — **concluir ou rejeitar um
  pedido de exclusão de dados de um aluno, que é uma ação definitiva e protegida por lei (LGPD)**)
  disparavam a ação assim que clicados, **sem pedir confirmação nenhuma**. Agora todos pedem
  confirmação antes.
- Quando o professor marca presença numa aula ao vivo, o ícone já muda de cor na hora do toque, sem
  esperar o servidor responder — pensado pra quem está marcando vários alunos rápido, aula em
  andamento.
- Testado de verdade com a internet simulada em modo lento (3G) — o site continua funcionando, só
  mais devagar, sem travar nem dar erro.

### O que ficou mais bonito/acessível

- Conferido espaçamento, fonte, ícone, cor e sombra de cada tela contra o guia visual aprovado —
  tudo já estava certo, nenhum ajuste necessário.
- Testado em tamanho de tablet de verdade (o que você vai usar pra apresentar) — já funcionava bem
  nos dois formatos (deitado e em pé).
- **Bug real corrigido**: no mapa de bikes (escolher onde sentar), o espaço de cada bike ficava
  pequeno demais pra tocar direito no celular e também quando a tela dividia em duas colunas no
  tablet — hoje cada bike tem o tamanho mínimo recomendado pra toque (44 pixels), e quando não cabe
  tudo, dá pra arrastar o dedo pro lado em vez de ficar espremido.

### O que ficou garantido que funciona (e vai continuar funcionando)

- Criei um teste automático novo (`pnpm e2e`) que abre o site de verdade num navegador e **clica em
  cada botão, link e aba de cada uma das telas, pros 4 perfis** (aluno, professor, administração,
  financeiro) — 57 verificações ao todo. Ele falha sozinho se algum botão não fizer nada, der erro
  ou cair numa página quebrada. Isso significa que, se alguém mexer no código no futuro e quebrar
  um botão sem perceber, esse teste avisa — sem precisar clicar manualmente em tudo de novo.
  Rodando hoje: **57 de 57 passando**.
- Esse mesmo teste simula o fluxo inteiro de um cliente de verdade: compra um pacote, reserva uma
  bike, cancela, reserva de novo, o professor marca a presença dele, e a gestão confere a venda no
  financeiro — tudo automático, continua passando.
- Conferida a lista completa de funcionalidades pedidas (área do aluno, do professor e da gestão) —
  nada faltando.

### O site agora é instalável (vira um "aplicativo")

No celular ou tablet, dá pra "adicionar à tela inicial" — abre em tela cheia, com o ícone da marca,
sem a barra de endereço do navegador. Se a internet cair no meio do uso, aparece um aviso educado
("Você está sem conexão") em vez de uma tela de erro do navegador. Importante: **nenhum dado de
reserva, crédito ou pagamento fica guardado no aparelho** — só o visual (logo, imagens) fica salvo
pra abrir mais rápido. Isso foi de propósito, pra nunca mostrar uma informação desatualizada.

### Dependências importantes atualizadas (sem quebrar nada)

Atualizei 4 peças importantes por trás do sistema (Fastify, o "motor" que atende os pedidos da API;
Zod, que valida tudo que entra; Vitest, que roda os testes automáticos; e Faker, usado só para gerar
os dados de teste) para as versões mais novas — isso evita que o projeto fique "preso" numa versão
antiga e sem atualização de segurança no futuro. Cada uma foi atualizada sozinha, testada por
completo, e só depois a próxima. **Um bug real foi encontrado e corrigido nesse processo**: depois
de atualizar, salvar as configurações da gestão e salvar o tema da aula do professor pararam de
funcionar (um bloqueio de segurança do navegador — CORS — passou a recusar esse tipo de pedido por
padrão). Só o teste automático novo (`pnpm e2e`) pegou esse problema — nenhum teste da API sozinho
teria encontrado.

### ⚠️ Pendente — decisão seria seu (não fiz essa parte sozinho)

Ao rodar uma verificação de segurança nas dependências (`pnpm audit`), descobri que a versão do
**Next.js** usada no site (14.2.35) tem **3 falhas críticas e 9 graves já conhecidas e públicas**
(incluem a possibilidade de rodar código no servidor sem precisar de senha, em certas condições) —
e **não existe mais correção dentro da própria versão 14**: a correção só existe a partir da
versão 15. Trocar de versão 14 para 15 é uma mudança grande o bastante (muda como o site busca
dados internamente) que achei melhor não fazer por conta própria, bem no fim da rodada, sem te
avisar antes — é exatamente o tipo de decisão de risco x trabalho que prefiro que você veja antes.
**Se quiser, posso fazer essa atualização numa próxima sessão**, com todo o mesmo cuidado das
migrações acima (um passo de cada vez, testando tudo, com tela de antes/depois). As outras
vulnerabilidades que o `pnpm audit` apontou são de ferramentas que só rodam na hora de programar
(nunca no site publicado) ou têm risco muito baixo pro jeito que usamos — detalhes na Fase 8, mais
abaixo.

Fora isso, nada ficou pela metade. O que não foi feito nesta rodada (ligar o EVO de verdade) já
era um combinado anterior, de uma etapa futura — continua documentado em `DECISIONS.md`.

### Roteiro de 10 minutos pra conferir no tablet

1. **Instalar como app**: abra o site no Chrome/Safari do tablet → menu → "Adicionar à tela
   inicial". Deve abrir sem a barra de endereço, com o ícone rosa da Cycle Club.
2. **Modo avião**: com o app já aberto uma vez, ative o modo avião e abra o app de novo — deve
   aparecer "Você está sem conexão" em vez de travar ou dar erro do navegador. Desative o modo
   avião, toque em "Tentar de novo".
3. **Área do aluno**: entre, veja a agenda carregar com os blocos cinza pulsando por um instante
   (não tela branca), escolha uma aula de bike, toque numa bike pequena — deve ser fácil de acertar
   com o dedo. Reserve e veja a confirmação flutuante aparecer embaixo.
4. **Cancelar**: cancele a mesma reserva — deve pedir confirmação antes.
5. **Girar o tablet**: deitado e em pé, a tela de agenda e a de relatórios da gestão (se tiver
   acesso) devem se reorganizar bem, sem cortar nem espremer nada.
6. **Gestão → Aprovações**: se houver um pedido de ajuste/substituição/exclusão pendente, toque em
   "Aprovar"/"Recusar" — deve SEMPRE pedir confirmação antes de executar.
7. **Internet lenta**: se tiver como simular (modo avião ligando/desligando rápido, ou um lugar com
   sinal fraco de propósito), navegue por 2-3 telas — não deve travar, só demorar um pouco mais.

---

---

## Checklist por fase

- [x] Fase 0 — Linha de base (Playwright, `pnpm shots`, medições)
- [x] Fase 1 — Arquitetura
- [x] Fase 2 — Desempenho e leveza
- [x] Fase 3 — Fluidez
- [x] Fase 4 — Visual mais bonito e harmônico
- [x] Fase 5 — Completo e sem botão fantasma
- [x] Fase 6 — Site instalável (PWA leve)
- [x] Fase 7 — Pendências da rodada de segurança
- [x] Fase 8 — Segurança (regressão)
- [x] Fase 9 — Fechamento

Decisões tomadas sem perguntar (fora do óbvio) vão para `DECISIONS.md`, não aqui.

---

## Fase 0 — Linha de base

- Instalado `@playwright/test` (workspace root) + Chromium.
- `pnpm shots [antes|depois]` (`scripts/shots.mjs`): sobe a API+site com `DEV_SKIP_2FA=true` (se
  ainda não estiverem no ar), loga como aluno/professor/admin/financeiro pelo atalho de dev, resolve
  ids de rotas dinâmicas (`sessionId`, código de indicação) consultando a própria API, e tira
  `fullPage` screenshot de cada rota × 4 tamanhos (390×844, 820×1180, 1180×820, 1440×900) —
  financeiro só em 1 tamanho (390×844), por ser um subconjunto do admin (só pra confirmar
  visualmente que o acesso restrito funciona). Rodado: **194/195 capturas** em `design/review/antes/`
  (1 falha pontual de timing do Playwright na 1ª navegação de um contexto, não um bug do app —
  confirmado comparando com as outras 3 resoluções da mesma rota, que capturaram normalmente).
- `pnpm analyze` (`apps/web`, via `@next/bundle-analyzer` + `cross-env`, ambos pequenos e só de dev):
  gera relatório de tamanho de bundle em `apps/web/.next/analyze/*.html`.
- `pnpm perf` (`scripts/perf.mjs`): mede p50/p95 de 16 endpoints GET (os mais usados pelas 3 áreas)
  com 30 chamadas cada, local, com o seed.

### Medições "antes"

**Bundle JS por página** (First Load JS, gzip) — build de produção:
- Base compartilhada: **87,5 kB**
- Alunos: entre 92–124 kB, exceto `/aluno/estatisticas`: **197 kB** (recharts estático)
- Professor: entre 93–103 kB, exceto `/professor/desempenho`: **196 kB** (recharts estático)
- Gestão: entre 93–105 kB, exceto `financeiro` (208 kB) e `modalidades` (207 kB) (recharts estático)
- **Achado**: as 4 páginas com gráfico importavam `recharts` (~103 kB) direto no bundle da página,
  mesmo sem o gráfico aparecer na dobra. Corrigido na hora (puxado da Fase 2 porque era trivial e o
  número já estava na mão): `next/dynamic({ ssr: false })` nessas 4 páginas. Resultado imediato:
  `estatisticas` 197→**94,3 kB**, `desempenho` 196→**93,1 kB**, `financeiro` 208→**105 kB**,
  `modalidades` 207→**104 kB**. Todas as páginas do aluno agora ficam **abaixo dos 200 kB** da meta
  da Fase 2 com boa margem.

**API — p50/p95 (dev local, 30 chamadas por endpoint, com o seed)**: todos os 16 endpoints
testados (agenda, histórico, estatísticas, conquistas, planos, carrinho, ranking, pontos,
indicação, turmas do professor, painel/financeiro/lotação/pagamentos/equipe da gestão) ficaram
**abaixo de 11 ms de p95** — bem abaixo da meta de 200 ms da Fase 2. Não havia gargalo de API pra
resolver nesta rodada (índices/N+1 ainda serão revisados na Fase 1 por organização do código, não
por necessidade de performance medida).

**Commit desta fase:** ver `git log` (Fase 0 + o ajuste de bundle puxado da Fase 2).

## Fase 1 — Arquitetura

Auditoria completa (agente dedicado, 8 frentes: rotas finas, duplicação, validação de env, erros,
logs/PII, jobs, banco (índices/N+1/paginação), código morto) e todos os achados corrigidos:

**Rotas finas (lógica de negócio fora das rotas)**
- `auth.routes.ts`: a decisão "pula 2FA (aparelho lembrado) ou manda código" morava na rota, repetida
  nas 3 portas de login. Movida para `decidirComoContinuarLogin` em `auth.service.ts` — a rota só
  traduz o resultado pra cookie + resposta HTTP.
- `agenda.routes.ts`: o OR entre `listarAgenda` e `existeAlgumaAulaCadastrada` (EVO-CLIENTE.md item 1)
  morava na rota. Agora é `listarAgendaDoAluno`, um serviço só.
- `management.routes.ts`: a formatação do Excel combinado de pagamentos (cents→reais, data ISO)
  morava na rota `/exportar`. Agora é `linhasPagamentosParaExcel` em `reports-financial.service.ts`.

**Duplicação removida**
- `ACTIVE_BOOKING_STATUSES` (quais status de reserva contam como vaga ocupada) estava copiado em 11
  lugares — um deles (`relatorio-mensal.job.ts`) **tinha esquecido `FALTA_JUSTIFICADA`**, fazendo a
  lotação do relatório mensal por e-mail divergir silenciosamente da lotação mostrada no
  painel/relatórios sempre que havia falta justificada no período. Agora é uma fonte única
  (`lib/booking-status.ts`).
- As fórmulas de "% de ocupação média" e "nota média", copiadas em 5 lugares, agora são
  `percentualComUmaDecimal`/`mediaComUmaDecimal` em `lib/occupancy.ts`.

**Validação de env e erros**: já estavam sólidos (Zod no `env.ts` com mensagem clara; erro padronizado
único em `app.ts`) — revisado, nenhuma correção necessária.

**Logs/PII**: revisado — nenhum dado pessoal em log de produção. O único ponto que imprime e-mail +
código de 2FA/cadastro no terminal é **intencional e documentado** (FRONTEND.md item 6: bootstrap de
dev sem credencial real do EVO ainda) e só roda com `NODE_ENV=development` — mantido como está.

**Jobs agendados**
- **Trava contra execução concorrente** (não existia nenhuma): duas automações podiam rodar em
  paralelo se uma ainda estivesse em andamento quando o próximo tick do cron disparasse (ex.:
  confirmação de pagamento, a cada 1 min). Agora `runJob` pula se já existe um `Job` "EXECUTANDO"
  recente da mesma automação (uma execução "travada" — processo morto no meio — é ignorada depois de
  10 min, pra nunca bloquear a automação pra sempre). Testado (3 casos).
- **Lembrete de aula sem idempotência**: rodar o job de novo na mesma janela mandava o lembrete 2x
  pro mesmo aluno. Novo campo `Booking.reminderSentAt` filtra quem já recebeu. Testado.
- Todos os outros jobs já eram idempotentes (confirmado item a item).

**Banco — índices, N+1, paginação**
- Índices novos: `Sale([status, nextPollAt])` e `Sale([status, paidAt])` (consultados pelo job de
  confirmação de pagamento a cada 1 min, e pelos relatórios financeiros); `MemberMembership([active,
  endDate])` (créditos vencendo, previsão de receita, painel); `WaitlistEntry([status, respondsBy])`
  (expiração da lista de espera, busca em todas as sessões de uma vez).
- N+1 corrigidos (consulta em lote pré-carregada, em vez de 1-2 consultas por item dentro de um
  loop): `agenda-sync.service.ts`, `financeiro-sync.service.ts`, `reports-students.service.ts`
  (funil experimental), `sequencia-pos-experimental.job.ts`.
- Paginação: `/aluno/historico` e `/gestao/auditoria` agora aceitam `?pagina=` (antes, histórico de
  anos de aula ou o log de auditoria inteiro vinham numa resposta só — e o log de auditoria, sem
  paginação nenhuma, tornava registros antigos **permanentemente inacessíveis** pela API, por trás
  de um `take` fixo sem `skip`). Telas do aluno e da gestão ganharam botão "Carregar mais". Relatório
  de inadimplência (sem filtro de período) ganhou um limite de 500 registros.

**Código morto removido**: dependências nunca importadas — `uuid`, `@fastify/multipart`,
`@fastify/static` (apps/api) e `date-fns-tz` (apps/web, diferente do `apps/api` que usa de verdade).
Nenhum arquivo órfão nem bloco de código comentado encontrado.

**Bug de teste encontrado de brinde**: um teste de conquistas (`sequenciaSemanas`) dependia do dia da
semana em que a suíte rodasse — a fixture usa uma sessão "amanhã", que vira de semana ISO quando o
teste roda num domingo (como aconteceu nesta própria rodada). Corrigido fixando a sessão pra "agora".

**Commit desta fase:** ver `git log`.

## Fase 7 — Pendências da rodada de segurança (itens 2 e 3 feitos adiantados; item 1 concluído agora)

**Item 1 — migrações de dependência (todas feitas, uma por vez, cada uma com commit próprio):**

1. **`@faker-js/faker` 9→10**: baixo risco (só usado no `seed.ts`, nunca em código de produção nem
   testes). Nenhuma mudança de código — todas as APIs usadas já eram estáveis desde a v8. Validado
   rodando o `pnpm seed` de verdade (120 alunos, 7154 reservas, sem erro).
2. **`vitest` 2→5** (direto, sem parar no 3 — `MELHORIAS.md` pedia "3+"): config do projeto é simples
   (`environment`, `include`, `globalSetup`, `fileParallelism`), nenhuma dessas opções mudou entre as
   versões. Zero mudança de código necessária.
3. **`zod` 3→4**: 3 mudanças reais — `z.record(valor)` agora exige os 2 tipos (chave e valor), em 3
   lugares; `z.literal(valor, { errorMap })` virou `{ message }`, no aceite da política de
   privacidade do cadastro. `.email()`/`.url()` com mensagem customizada continuam funcionando sem
   mudança nenhuma (zod 4 manteve compatibilidade).
4. **`fastify` 4→5 com todos os plugins** (`@fastify/cookie`/`cors`/`helmet`/`rate-limit`/`swagger`/
   `swagger-ui`, todos precisam subir juntos — versão antiga de plugin não roda em Fastify 5): a
   migração mais arriscada das 4, e a única que achou um bug de verdade — **`@fastify/cors` 11 mudou
   o `methods` padrão e passou a bloquear `PUT` no preflight**, quebrando "salvar configurações" e
   "salvar tema da aula" (ambos usam `PUT`). Só o `pnpm e2e` pegou esse bug (é um erro de CORS no
   console do navegador, não aparece em teste de API nenhum, que não testa preflight). Corrigido
   deixando `methods` explícito no registro do `cors`. Também precisou trocar `"statusCode" in error`
   por `error instanceof Error && "statusCode" in error` no handler de erro — o Fastify 5 tipa o erro
   do handler como `unknown` (antes era `FastifyError`).

**Lição confirmada pela prática**: das 4 migrações, a única com um bug de verdade foi exatamente a
que o `pnpm e2e` (criado na Fase 5) pegou e as outras 3 ferramentas (typecheck, lint, `pnpm test`)
não pegariam sozinhas — prova concreta de que valeu a pena construir o teste de ponta a ponta antes
de chegar nesta fase.

**Validação de cada uma**: `pnpm typecheck && pnpm lint && pnpm test && pnpm e2e` (mais `pnpm build`
na da Fastify, e checagem manual de `/docs`, cabeçalhos do helmet e do rate-limit) — todas as 4
terminaram 100% verdes, um commit por migração.

## Fase 7 — itens 2 e 3 (feitos numa rodada anterior, adiantados)

Feitos fora de ordem enquanto esperava resultado de testes de fundo das fases 0/1 — registrados aqui
pra não duplicar trabalho depois. O item 1 (migrações de dependência) continua pendente, na ordem.

**Item 2 — Política de privacidade**: `packages/shared/src/legal.ts` reescrito com a estrutura que a
LGPD pede: quem é o controlador, quais dados e para quê, base legal de cada uso, com quem
compartilha (EVO, gateway de pagamento, Resend), por quanto tempo guarda, direitos do titular e como
exercer. Pontos que dependem de uma decisão da gestão ou de advogado marcados com `[REVISAR]`
explícito no próprio texto (CNPJ, prazo de retenção fiscal, contato do encarregado). Aviso
"RASCUNHO — revisar com advogado" continua visível no topo e no fim do texto.

**Item 3 — `HttpEvoClient.createMember` pronto pra permissão**: antes, recusava a chamada sem nem
tentar (sabíamos que a permissão "Cliente – Edição" não existia). Agora tenta a chamada real — se o
EVO devolver 401/403 (sinal mais universal de "token sem permissão"), vira um erro específico
(`EVO_PERMISSAO_FALTANDO`) com aviso claro; qualquer outro erro passa normal. Quando o Gustavo
conseguir a permissão com o suporte do EVO, o cadastro de aluno novo em `EVO_MODE=live` passa a
funcionar **sem precisar de outro deploy**. A falta de permissão durante o cadastro agora também
fica registrada na auditoria (`logAudit`), pra gestão ver um aviso claro — antes só o aluno via uma
mensagem genérica, sem rastro nenhum pra quem administra o sistema. Testado (3 casos: 403 traduzido,
outro erro não confundido, sucesso quando a permissão existir).

**Nenhuma chamada real foi feita ao EVO** — tudo testado com `fetch` mockado (igual aos testes
existentes do `HttpEvoClient`), sem autorização nem necessidade dela.

## Fase 2 — Desempenho e leveza

O trabalho pesado desta fase (os gráficos fora do bundle inicial) já tinha sido feito na Fase 0,
porque os números de bundle já estavam na mão. O que faltava:

**Fontes e imagens**: já estavam ótimas — `next/font/local` só com os pesos realmente usados
(Montserrat 400/700, Batsand 400, `display: swap`), `next/image` em todo lugar que mostra foto
(nenhum `<img>` cru no projeto). Nenhuma mudança necessária.

**Bibliotecas pesadas de animação**: nenhuma no projeto (framer-motion, gsap, lottie, animejs,
react-spring, three) — confirmado por busca no `package.json` e no código. Nenhuma mudança
necessária.

**Cabeçalho de cache pros arquivos estáticos**: o servidor é self-hosted (não é Vercel), então só o
`_next/static/*` (JS/CSS/fontes do `next/font`) ganhava cache forte automático — o conteúdo de
`public/` (logo em SVG, as 2 imagens) não tinha nenhum `Cache-Control`. Adicionado `headers()` em
`next.config.mjs` com `public, max-age=31536000, immutable` só pra esses arquivos (`logo.svg`,
`logo-color.svg`, `images/*`). Testado de verdade: build de produção, servidor rodando, `curl -I`
confirmando o cabeçalho em `/logo.svg` e `/images/cycling.png`, e confirmando que a regra **não**
vaza pras páginas HTML (`/aluno/login` continua com o cache padrão do Next, sem `immutable`).

**Componentes de servidor onde possível**: auditado — a home (`/`) e as 3 telas de login (aluno,
professor, gestão) já são Server Components, delegando toda a parte interativa (formulário, 2FA,
botão de login rápido de dev) pra componentes `"use client"` menores (`LoginFlow`, `DevQuickLogin`).
O resto do site é área logada com dado por aluno/professor/unidade vindo via cookie de sessão lido
no navegador (`useApiData` + `fetch` com `credentials: include`) — virar Server Component exigiria
mover a leitura de sessão e todo esse fetch pro servidor (mudança de arquitetura grande, fora do
tamanho desta rodada). Nenhum Client Component encontrado que pudesse, sem essa mudança maior,
virar Server Component.

**Cache leve no front / evitar pedido repetido**: `lib/api.ts` não tinha cache nenhum — toda troca
de tela refazia a chamada à API do zero, mesmo voltando pra uma tela visitada há 2 segundos, e dois
componentes pedindo o mesmo dado ao mesmo tempo geravam 2 chamadas de rede idênticas. Adicionado um
cache em memória **sem nenhuma biblioteca nova**: `api.get` guarda a *promise* de cada caminho por
10 segundos (cobre ida-e-volta rápida entre telas e pedidos concorrentes pelo mesmo dado); qualquer
`api.post/put/delete` que der certo limpa o cache inteiro. Essa regra "limpa tudo em qualquer
mutação" foi escolhida de propósito em vez de tentar adivinhar o que cada ação afeta — é mais
simples e, principalmente, mais segura: nenhuma tela pode mostrar dado velho depois de uma ação do
próprio usuário (reserva, cancelamento, compra, presença, **login e logout, que também são POST** —
então trocar de usuário no mesmo navegador nunca reaproveita cache de outra pessoa).

**Prefetch dos links principais**: já funciona — `LinkButton` e todo link de navegação (`Sidebar`,
`BottomNav`, `PublicNav`) usam o `<Link>` do Next.js, que pré-carrega rotas automaticamente por
padrão. Nenhuma mudança necessária.

**API**: já estava bem abaixo da meta (Fase 0: todos os 16 endpoints testados com p95 < 11 ms,
meta era < 200 ms) — nada a otimizar aqui especificamente por performance (os índices e N+1 da
Fase 1 foram por organização/corretude, não porque algo estivesse lento).

**Resultado consolidado desta fase** (bundle JS por página, gzip, First Load JS):
- Todas as páginas do aluno, professor e gestão agora ficam **abaixo de 125 kB** (a maior é
  `/aluno/cadastro`, 125 kB, puxada pelo formulário de cadastro com várias etapas — ainda assim
  bem abaixo dos 200 kB da meta).
- As 4 páginas com gráfico (que chegavam a 196–208 kB com `recharts` estático) ficam agora entre
  93–105 kB.

**Validação:** `pnpm typecheck && pnpm lint` verdes (raiz, as 3 pacotes). `pnpm --filter
@cycle-club/api test` verde (162 testes — nenhum teste de API foi afetado por esta fase, que só
tocou `apps/web`, mas a suíte roda de novo por completo antes de cada commit, como manda o
`MELHORIAS.md`). Build de produção verificado manualmente (ver cabeçalho de cache acima).

**Commit desta fase:** ver `git log`.

## Fase 3 — Fluidez

Auditoria completa feita por um agente dedicado em todas as 48 páginas (`app/**/page.tsx`) antes
de mexer em qualquer código — achados com arquivo:linha pra cada uma das 7 frentes abaixo. Todas
corrigidas.

**Esqueletos no lugar de spinner solto**: criado `components/ui/Skeleton.tsx` (4 formatos — lista,
cartões, estatísticas, tabela — todos CSS puro com `animate-pulse` do Tailwind, nada de
biblioteca). Trocado `<Spinner/>` por um desses formatos em **38 das 39 páginas** que mostravam
spinner durante o carregamento (classificação de formato feita página por página pelo agente de
auditoria). A única exceção deliberada: `gestao/configuracoes` (tela de formulário puro, sem
nenhuma lista pra dar forma a um esqueleto — um spinner genérico continua sendo a opção mais
honesta ali).

**Toasts padronizados**: criado `components/ui/Toast.tsx` (contexto + CSS puro, sem biblioteca),
montado uma vez no `app/layout.tsx`. Confirmação de ação substituiu o padrão antigo (`Alert`
inline que ficava preso na tela até a próxima ação) em cerca de 20 telas — reservar, cancelar,
marcar presença, comprar, aplicar cupom, aprovações da gestão, criar cupom/evento/usuário,
salvar configurações, disparo de e-mail, etc. 3 exceções deliberadas (resgate de cupom de pontos,
sincronizar grade/financeiro) documentadas no `DECISIONS.md`, porque a mensagem precisa ficar
visível por mais tempo do que um toast de 4s permite.

**Bug real corrigido no meio do caminho — falha silenciosa em `ConfirmDialog`**: o modal de
confirmação (usado em cancelar reserva, desativar cupom, liberar bike etc.) não tinha nenhum
`catch` — se a ação confirmada falhasse, a *promise* ficava rejeitada sem dono: o modal nunca
fechava, nada aparecia pro usuário, e nada ficava registrado. Corrigido direto no componente
(`ConfirmDialog.tsx`): agora qualquer erro vira um toast de erro e o modal continua aberto pra
tentar de novo. Ganho de quebra: como o conserto foi no componente compartilhado, todo `useConfirm()`
do app (são uns 10 lugares) ganhou o comportamento certo de uma vez, sem precisar editar cada um.

**3 aprovações da gestão sem confirmação nenhuma**: "Aprovar/Recusar ajuste de horário",
"Aprovar/Recusar substituição" e — o mais grave — **"Concluir exclusão"/"Rejeitar" de pedido de
exclusão de dados (LGPD)** disparavam a ação assim que o botão era clicado, sem nenhuma pergunta
de confirmação, apesar de "concluir exclusão" ser uma ação irreversível de apagar dados de um
aluno de verdade. Corrigido com `useConfirm()` nos 3 pares de botão (`gestao/aprovacoes`), com uma
descrição explícita avisando que a exclusão não pode ser desfeita.

**Atualização otimista**: implementada de verdade (com desfazer em caso de erro) em **marcar
presença** (`professor/turmas/[sessionId]`) — o ícone de presente/falta muda de cor na hora do
toque, antes mesmo da resposta do servidor, importante numa aula ao vivo onde o professor marca
vários alunos em sequência rápida. Em **reservar/cancelar** optei por feedback imediato de "em
andamento" (botão com spinner assim que o toque acontece) em vez de otimismo de verdade — mutar o
mapa da sala/histórico ANTES da confirmação do servidor arriscaria mostrar uma bike como "seu" que
outra pessoa já tinha reservado primeiro. Razão completa no `DECISIONS.md`.

**Botões sem estado de carregando**: 7 pontos encontrados pela auditoria sem `loading`/`disabled`
durante a chamada à API — "Reservar" e "Entrar na lista de espera" (podiam ser clicados 2x sem
nenhum feedback visual), "Reenviar código" (2FA e cadastro), e os 6 botões de aprovação da gestão
(resolvidos junto com a confirmação acima). Todos corrigidos.

**Mensagem de erro humanizada**: auditoria não achou nenhum vazamento de erro técnico (stack
trace, JSON cru, texto em inglês) — já estava sólido desde antes, por causa do padrão único
`ApiError`/`useApiData`. Nenhuma mudança necessária aqui.

**2 bugs reais de estado vazio/carregando encontrados de brinde**:
- `gestao/configuracoes`: a lista de modelos de e-mail não tinha NENHUMA checagem de
  carregando/erro/vazio — uma lista vazia simplesmente não mostrava nada embaixo do título, sem
  explicação. Corrigido com o mesmo padrão usado no resto do app.
- `gestao/email`: o histórico de envios confundia "ainda carregando" e "deu erro" com "não tem
  nenhum e-mail" (a consulta nem desestruturava `loading`/`error`, só verificava se os dados eram
  `null`) — então uma falha de rede aparecia pro admin como "nenhum e-mail disparado ainda", sem
  nenhuma pista de que algo tinha dado errado. Corrigido desestruturando e checando os 3 estados
  separadamente.

**Transições CSS e `prefers-reduced-motion`**: o Tailwind já usa 150ms por padrão em `transition`
(dentro da faixa pedida de 150–250ms) — nenhuma mudança de duração necessária. O que faltava de
verdade era respeitar quem pede menos movimento no sistema operacional: adicionado em
`globals.css` um `@media (prefers-reduced-motion: reduce)` global que zera a duração de toda
transição/animação da interface — mais simples e confiável do que marcar `motion-reduce:` em cada
elemento individualmente.

**Testado sob rede 3G simulada de verdade** (`pnpm check-3g`, script novo baseado em Playwright +
CDP do Chromium, perfil "Slow 3G" do DevTools — 400ms de latência, ~500kbps): as 3 rotas
verificadas (`/aluno`, `/aluno/historico`, `/aluno/planos`) carregaram por completo em 30–33s cada
**em modo de desenvolvimento** (bundle não otimizado/não minificado) sob essa rede simulada, sem
nenhum erro de console e sem travar — dado que o bundle de produção de cada página já mede menos
de 125 kB (Fase 2), o carregamento real em produção sob a mesma rede é bem mais rápido do que isso.
Durante o desenvolvimento desse script, um bug de verdade apareceu e foi corrigido: o processo
filho da API/do site, no Windows, não morre com um `.kill()` simples quando é criado com
`shell:true` (o `.kill()` só mata o `cmd.exe` intermediário, não os processos reais por baixo) —
corrigido usando `taskkill /T /F` (mata a árvore inteira) no Windows.

**Validação:** `pnpm typecheck && pnpm lint` verdes. `pnpm --filter @cycle-club/api test` verde
(162 testes). `pnpm --filter @cycle-club/web build` verde, com os bundles praticamente do mesmo
tamanho de antes (a maior diferença foi +1 kB em algumas páginas, pelo toast/esqueleto novos).
`pnpm check-3g` verde.

**Commit desta fase:** ver `git log`.

## Fase 4 — Visual mais bonito e harmônico

**Auditoria de espaçamento/fonte/ícone/raio/sombra contra os tokens**: feita via busca no código
inteiro (não só inspeção visual). Espaçamento: nenhum valor de `padding`/`margin`/`gap` em pixel
arbitrário fora da escala do Tailwind (checado por busca — zero ocorrências). Ícones: tamanhos
variam entre `h-3`/`h-3.5`/`h-4`/`h-5`/`h-6` de forma consistente com a hierarquia visual (ícone de
seção vs. ícone inline), não por acidente. Raios "arbitrários" (`rounded-[Npx]`) nos componentes de
input (10px), item de menu lateral (9px), tag/mapa de calor (7px), selo de legenda (3px) e medalha
de conquista (22px) foram conferidos um a um contra `design/cycle-club-frontend/dist/styles.css`
(o protótipo aprovado) — **todos batem exatamente com o valor original do design**, não são
inconsistência: o protótipo já definia esses elementos menores com raio próprio, diferente dos 2
tokens gerais (`rounded-card`=16px, `rounded-control`=12px). Sombras: só 3 usos, todos brilhos
coloridos sutis e intencionais (medalha, plano em destaque, gaveta do menu), igual ao protótipo.
**Nenhuma mudança necessária** — o trabalho cuidadoso das rodadas anteriores (`FRONTEND.md`) já
deixou isso sólido.

**Tablet de verdade (820×1180 e 1180×820)**: capturado um conjunto completo de telas nesses 2
tamanhos (mais os 2 já existentes) para TODOS os perfis — 194 capturas, script `shots.mjs`
reaproveitado (não é a captura oficial "antes/depois", fica numa pasta separada só pra esta
auditoria). Inspeção visual de uma amostra representativa (painel do aluno, painel/financeiro da
gestão nos dois tamanhos, lista do professor, tabela de pagamentos) — os dois tamanhos já ficam
bons: a 820px (abaixo do `lg:`) usa menu-gaveta + grade de 2 colunas, sem parecer "celular
esticado"; a 1180px (acima do `lg:`) já ganha a barra lateral fixa e as grades de até 5 colunas,
sem parecer "desktop espremido". Nenhuma mudança de breakpoint foi necessária — a escolha de
`lg:` (1024px) como ponto de corte já funciona bem nos dois tamanhos de tablet pedidos.

**Bug real encontrado e corrigido — alvo de toque abaixo de 44px no mapa de bikes**: a inspeção
visual sozinha não pegaria isso (a captura automática de tela não carrega com os parâmetros de URL
que a página realmente usa em uso normal — limitação conhecida do `shots.mjs`), então medi de
verdade com um script Playwright à parte, navegando com os parâmetros certos e lendo a largura
real de uma bike renderizada (`getBoundingClientRect()`). Resultado: **22,6px no celular (390px) e
30,5px na visão dividida em 2 colunas do tablet paisagem (1180px)** — bem abaixo do mínimo de 44px
pedido nesta fase. Causa: a grade de 9 colunas (`BikeGrid.tsx`) usava `minmax(0, 1fr)`, deixando a
célula espremer até qualquer tamanho pra caber todas as 18 bikes na largura disponível. Corrigido
trocando pra `minmax(44px, 1fr)` (a célula nunca fica menor que o alvo de toque mínimo) com a
grade dentro de um contêiner `overflow-x-auto` (se não couber tudo, rola de lado em vez de
espremer — comportamento comum e aceito em grades densas). Isso expôs um segundo problema, mais
sutil: sem `min-w-0` no cartão que envolve o mapa, o item de grid/flex não deixava a grade
encolher, e a PÁGINA INTEIRA ganhava rolagem horizontal no celular em vez de só o mapa — corrigido
adicionando `min-w-0` nos 2 lugares onde `<BikeGrid/>` é usado (reserva do aluno e relatório de uso
da sala da gestão). Medido de novo depois do conserto: 44px nos dois casos, confirmado também
visualmente (a página volta a caber exatamente na largura da tela, com as bikes fora da vista
alcançáveis arrastando o dedo dentro do cartão).

**Acessibilidade**: foco visível já estava global (`:focus-visible` em `globals.css`, da rodada de
design anterior). Auditoria de todo `<button>` sem `aria-label` no projeto: todos os que restam ou
têm texto visível (nome acessível vem do próprio texto, não precisa de `aria-label`) ou já têm
`aria-label` — nenhum botão só-com-ícone sem rótulo encontrado. Alvos de toque: já há um token
dedicado (`min-h-touch`/`min-w-touch` = 44px) usado consistentemente em botões só-com-ícone — o
único alvo abaixo de 44px encontrado foi o do mapa de bikes acima, já corrigido.

**Validação:** `pnpm typecheck && pnpm lint` verdes (raiz). `pnpm test` verde (162 testes).
`pnpm --filter @cycle-club/web build` verde, tamanhos de bundle praticamente inalterados.

**Commit desta fase:** ver `git log`.

## Fase 5 — Completo e sem botão fantasma

**Auditoria de completude** (CLAUDE.md seção 6, EVO-CLIENTE.md, OPCAO-B.md): todo item das 3 áreas
(22 do aluno, 7 do professor, 20 da gestão) já tem tela/rota correspondente, confirmado de duas
formas — lendo o código de cada rota e, principalmente, pelo teste automático anti-botão-fantasma
abaixo (que de fato clica em cada botão de cada tela e prova que funciona, não só que existe).
Nenhuma funcionalidade faltando encontrada. Os únicos itens "pendentes" que apareceram numa busca
no `DECISIONS.md` são decisões já tomadas e documentadas em rodadas anteriores, fora do escopo de
hoje (ex.: `EvoClient.updateSchedule` propositalmente não implementado, webhook `RESERVA` mínimo
até existir o payload real do EVO, integração EVO real ainda não iniciada) — nenhuma é um botão
fantasma ou tela faltando.

**`pnpm e2e` criado do zero** (não existia): `playwright.config.ts` na raiz, usando o próprio
suporte do Playwright a `webServer` (API + site, com `DEV_SKIP_2FA=true`) em vez de reinventar
spawn/kill manual — já sobe os servidores se não estiverem no ar e derruba os dois ao final,
sozinho. Dois arquivos de teste novos em `e2e/`:

**Teste automático anti-botão-fantasma** (`e2e/anti-botao-fantasma.spec.ts`, 51 casos): por perfil
(aluno, professor, admin, financeiro — mais rotas públicas), abre cada uma das 48 rotas da seção 6
do CLAUDE.md e clica em todo botão/link/aba **de verdade visível na tela** (não só confere que o
elemento existe no HTML), falhando se: nada acontecer, a navegação cair numa 404, aparecer erro de
console (que não seja o próprio navegador logando uma resposta HTTP de erro já tratada, como o 401
esperado de `/auth/me` numa página pública) ou a API responder 5xx. Ação destrutiva atrás de
confirmação (cancelar reserva, desativar cupom, **concluir exclusão de dados LGPD**) é clicada até
abrir o modal (prova que o botão funciona) e fechada pelo "Cancelar" do próprio modal, sem executar
de fato. Os links do menu lateral/inferior (iguais em todas as rotas de um perfil) são clicados só
1x por perfil, não repetidos a cada rota — **achado real de desempenho do próprio teste**: a
primeira versão re-clicava os ~20 links de navegação em cada uma das 21 rotas da gestão (~400
cliques redundantes só de menu), deixando a suíte tão lenta que parecia travada (rodou por mais de
10 minutos sem terminar, antes de eu perceber e corrigir o desenho do teste).

**Teste de fluxo completo** (`e2e/fluxo-completo.spec.ts`, 6 passos sequenciais): aluno compra um
pacote de crédito (Pix→Cartão) → reserva uma bike → cancela → reserva de novo → professor marca
presença → gestão confere a venda no relatório financeiro (valor batendo com uma consulta direta à
API, não só "a tela carregou") e que os relatórios/auditoria também carregam. Todo passo usando as
telas de verdade (não chamada direta à API, exceto pra conferir o resultado).

**Bugs reais do próprio teste corrigidos ao longo do caminho** (nenhum é bug do app):
- Fixture pegava a 1ª aula disponível, que podia ser **hoje** — e uma aula de hoje pode já ter
  começado a qualquer hora do dia em que o teste rodar (`criarReserva` recusa reservar aula já
  começada). Corrigido começando a busca em "amanhã", nunca "hoje" — mesma lição já registrada
  nas fixtures de teste da própria API.
- O professor de teste só vê (e só pode marcar presença) nas turmas que ELE dá — óbvio depois de
  ver o erro, mas a 1ª versão reservava uma aula de QUALQUER professor do seed. Corrigido com uma
  função que acha uma aula dada especificamente pela conta `PROFESSOR` de teste.
- Reserva/cancelamento de uma rodada anterior do teste (banco de dev persistente, não resetado a
  cada `pnpm e2e`) podia deixar o aluno já reservado, travando a rodada seguinte — corrigido
  checando e limpando pelo histórico antes de reservar de novo (idempotente).

**Scripts endurecidos conforme a nova regra do CLAUDE.md ("execução contínua")**: `shots.mjs` e
`demo.mjs` ganharam watchdog de timeout geral e `taskkill /T /F` (mata a árvore de processos
inteira no Windows — `.kill()` sozinho só mata o `cmd.exe` intermediário do `shell:true`, deixando
API e site órfãos rodando pra sempre). Achado rodando de verdade: uma captura de tela ficou presa
mais de 10 minutos sem log nenhum até eu encerrar manualmente — o motivo (nenhum timeout global)
e o conserto estão registrados aqui e no `DECISIONS.md`.

**Validação:** `pnpm typecheck && pnpm lint` verdes. `pnpm test` verde (162 testes, API inalterada
nesta fase). `pnpm --filter @cycle-club/web build` verde. `pnpm e2e` verde — **57 testes passando**
(51 anti-botão-fantasma + 6 do fluxo completo), ~3,6 minutos.

**Commit desta fase:** ver `git log`.

## Fase 6 — Site instalável (PWA leve)

**Ícones gerados a partir da marca aprovada**, sem nenhuma biblioteca de imagem nova (nem `sharp`,
nem ImageMagick): um script descartável usou o próprio Chromium do Playwright (já devDependency)
pra recortar com precisão o símbolo "C²" de `design/marca/Logo/Marca 1.png` — a área exata do
ícone foi medida programaticamente (varredura de pixels não-brancos), não chutada — e desenhá-lo
sobre um fundo escuro quadrado (`#09080E`, o token `base`), em 4 tamanhos: `icon-192.png`,
`icon-512.png`, `icon-maskable-512.png` (mais respiro, pra não cortar em ícone adaptativo do
Android) e `apple-touch-icon.png` (180×180). Ficam em `apps/web/public/icons/`.

**`manifest.json`**: nome, cores (fundo e tema = `#09080E`, igual ao app) e os 3 ícones acima,
`display: standalone` (abre sem a barra de endereço do navegador, como um app de verdade). Ligado
no `app/layout.tsx` via `metadata.manifest` do Next.js (mais `appleWebApp` e `viewport.themeColor`
pro Safari/iOS tratar como instalável também).

**Service worker sem biblioteca nenhuma** (`public/sw.js`, ~60 linhas de JS puro — nada de Workbox):
cacheia **só arquivo estático de verdade** (`_next/static/*`, `/icons`, `/fonts`, `/images`,
`logo.svg`, `manifest.json`) com estratégia cache-first. Qualquer outra coisa — toda chamada à API,
toda resposta dinâmica — passa direto pela rede, nunca entra no cache: dado de reserva ou crédito
velho seria pior do que não ter PWA nenhum, exatamente o risco que o `MELHORIAS.md` pede pra evitar
nesta fase. Página `/offline` nova (`app/offline/page.tsx`), estática e sem busca de dado nenhuma
(senão teria que ser pré-cacheada também), servida pelo service worker quando uma navegação falha
por falta de rede de verdade (estratégia network-first pra navegação, só cai pro offline se a rede
falhar).

**Testado de verdade, não só por inspeção de código**: build de produção, servidor no ar, aberto
num navegador de verdade (Claude in Chrome) — confirmado que o service worker registra e ativa
(`navigator.serviceWorker.getRegistrations()`), que o cache guardado contém **só arquivo estático**
(inspecionado via `caches.keys()`/`cache.keys()` — zero chamada de API no cache), e que a página
offline aparece de verdade: derrubei o servidor de produção e abri uma rota nunca visitada antes —
a tela "Você está sem conexão" com o botão "Tentar de novo" apareceu exatamente como esperado.

**Validação:** `pnpm typecheck && pnpm lint` verdes. `pnpm test` verde (162 testes). `pnpm e2e`
verde (57 testes — confirma que o service worker não quebra nenhuma tela). `pnpm --filter
@cycle-club/web build` verde, bundle praticamente do mesmo tamanho (manifest/SW são arquivos
estáticos servidos da pasta `public/`, não entram no bundle JS).

**Commit desta fase:** ver `git log`.

## Fase 8 — Segurança (regressão)

Checklist do `SEGURANCA.md` repassado rapidamente (ele já tinha sido todo resolvido numa rodada
anterior — ver commits antes desta, até `000317f`) — o objetivo aqui era só confirmar que nenhuma
das Fases 1-7 desta rodada abriu brecha nova.

- **Cabeçalhos de segurança (Helmet)**: confirmado de verdade com o servidor no ar —
  `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: SAMEORIGIN` todos presentes, intactos depois da migração do Fastify 4→5 e do
  `@fastify/helmet` 11→13 (Fase 7).
- **Rate limit**: confirmado com `curl` — `x-ratelimit-limit/remaining/reset` presentes e corretos
  (300/min, global), intacto depois da migração do `@fastify/rate-limit` 9→11.
- **Webhook com segredo**: `apps/api/src/modules/webhooks/webhook.routes.ts` revisado linha a linha
  — comparação em tempo constante (`timingSafeEqual`) continua exigindo o segredo, corpo limitado a
  10kb, intacto mesmo depois da mudança de schema do Zod (Fase 7) nesse mesmo arquivo.
- **IDOR**: auditados especificamente os 2 lugares onde EU MESMO adicionei paginação nesta rodada
  (Fase 1) — `historico.service.ts` e `audit.service.ts` — confirmando que o `skip`/`take` sempre
  acompanha o filtro de dono do dado (`where: { memberId }`/`where: { unitId }`), e que esses IDs
  vêm de `request.auth!.memberId`/`request.auth!.unitId` (sessão), nunca de parâmetro vindo do
  navegador. A própria suíte `pnpm e2e` do fluxo completo (Fase 5) também serve de prova indireta:
  o teste só passou depois de eu descobrir que o professor só vê turma que ele mesmo dá — ou seja,
  o controle de dono do dado está mesmo ativo (foi o que me obrigou a corrigir o teste).
- **XSS**: único `dangerouslySetInnerHTML` do projeto inteiro continua sendo o mesmo de sempre
  (pré-visualização da Caixa de e-mails dev, `gestao/dev/page.tsx`) — atrás de `NODE_ENV=development`
  E de login de gestão, e já revisado/aceito na rodada do `SEGURANCA.md`. Nenhum uso novo encontrado
  em nenhuma tela criada ou alterada nesta rodada.
- **Segredos fora do código**: `.env` não foi tocado em nenhuma fase (`git diff` contra o commit
  anterior ao início desta rodada confirma zero mudança). Nenhuma chamada nova a `console.log`/etc.
  com `EVO_SECRET_KEY`/`EVO_DNS` em nenhum commit desta rodada (só os `!!process.env...` de sempre).
  Nenhum `.env` real rastreado pelo git.

**`pnpm audit` — achado real, fora do escopo das 4 migrações da Fase 7, registrado para o Gustavo
decidir (não é uma correção que cabe eu fazer sozinho agora):**

> ⚠️ **O `next` instalado (14.2.35) tem várias vulnerabilidades sem correção dentro da própria
> versão 14 — inclusive 3 CRÍTICAS** ("Unauthenticated Remote Code Execution", em 2 formas
> diferentes da API de Otimização de Imagem e em servidores hospedados em Windows) **e 9 ALTAS**
> (negação de serviço, SSRF, desvio de Middleware). A Next.js só lançou correção dessas falhas a
> partir da **versão 15.5.x** — não existe patch 14.2.x mais novo que resolva. Como isso é uma
> troca de VERSÃO MAIOR do framework (não estava na lista de 4 migrações pedidas na Fase 7:
> Fastify/Zod/Vitest/Faker) e o Next.js 14→15 tem mudanças de comportamento conhecidas (APIs de
> request assíncronas, cache), decidi **não fazer essa migração por conta própria** agora, 2 fases
> antes do fechamento — registrando aqui para o Gustavo decidir se quer que eu faça essa quinta
> migração (com toda a mesma validação das outras 4: testes + e2e + prints) antes de ir pro ar, ou
> se prefere agendar isso como primeira tarefa da próxima rodada.
>
> As outras ~15 vulnerabilidades do `pnpm audit` (glob, minimatch, postcss) são **só de
> build/lint — nunca rodam no servidor em produção** (dependências do ESLint/Tailwind). `unzipper`
> e `uuid` desatualizados vêm de dentro do `exceljs` (geração de Excel) — o `unzipper` só seria
> explorável se o app LESSE um .xlsx enviado por alguém (o app só GERA Excel pra exportar relatório,
> nunca lê um enviado por ninguém) e o `uuid` com o bug específico (v3/v5/v6 com buffer manual) não
> é usado por nós nem pelo `exceljs`/`node-cron` do jeito que dispara o problema — risco aceito,
> sem ação disponível sem trocar o `exceljs` inteiro (não é pequeno nem justificado agora).

**Validação:** nenhuma mudança de código nesta fase (só verificação) — `pnpm typecheck`, `pnpm
lint`, `pnpm test` (162 testes) e `pnpm e2e` (57 testes) continuam verdes, herdados do estado já
validado ao fim da Fase 7.

**Commit desta fase:** ver `git log` (só documentação — nenhum código mudou).

## Fase 9 — Fechamento

- **`pnpm shots depois`**: 194/194 capturas com sucesso (melhor que o "antes" — 194/195, 1 falha
  pontual de timing já explicada na Fase 0) — salvo em `design/review/depois/`. Comparação visual
  de telas-chave (agenda do aluno, painel da gestão) confirma: **identidade visual idêntica** —
  mesmas cores, fontes, logo e layout, exatamente como pedido ("melhorar por dentro, sem redesenhar").
- **Build de produção do zero**: servidores de dev conferidos parados, `apps/web/.next` apagado,
  `pnpm build` (shared + api + web) rodado do zero — sucesso, 49 rotas geradas, nenhum erro.
- **`pnpm demo`**: banco resetado e populado de novo, servidores subiram e o endereço de rede
  (`http://<ip-da-máquina>:3000`) foi testado de verdade — `curl` respondendo 200 e tela de login
  conferida num navegador de verdade (Claude in Chrome), com a faixa "Modo demonstração" visível e
  o atalho de login rápido funcionando. Servidores derrubados ao final da verificação.
- **Resumo para o Gustavo**: escrito no topo deste arquivo, em português simples, com números
  concretos de antes/depois, o que foi corrigido, o que ficou pendente (e por quê) e um roteiro de
  10 minutos pra conferir no tablet.

**Commit desta fase:** ver `git log`.
