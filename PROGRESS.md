# Progresso — Cycle Club

> Leia este arquivo e o `DECISIONS.md` antes de continuar o trabalho. Nunca recomece do zero.

## Fases

- [x] **Fase 1** — Estrutura do monorepo, configs, lint, testes, `.env.example`, README inicial.
- [x] **Fase 2** — Schema Prisma completo + seed com dados falsos realistas.
- [x] **Fase 3** — Camada EVO: interface, `MockEvoClient`, `HttpEvoClient`, mappers e cache.
- [x] **Fase 4** — Autenticação dos 3 perfis + 2FA + sessões + permissões + auditoria.
- [x] **Fase 5** — Agenda, mapa da sala, reservas, cancelamento, lista de espera, repetir reserva, trazer amigo.
- [x] **Fase 6** — Checkout: carrinho, cupons, Pix e cartão (mock), planos, eventos especiais.
- [x] **Fase 7** — Aluno: histórico, estatísticas, conquistas, ranking, pontos, indicação, avaliações, .ics, avaliação física, treinos, aula experimental pública.
- [x] **Fase 8** — Professor: turmas, lista ao vivo, presença, ajustes, substituição, tema/playlist, desempenho.
- [x] **Fase 9** — Gestão: painel, todos os relatórios com exportação Excel, bikes, cupons, aprovações, configurações, equipe, disparo de e-mails.
- [x] **Fase 10** — Automações e jobs + Mailer + webhooks + simulador + status dos jobs.
- [x] **Fase 11** — Front-end de todas as telas, revisão de "nenhum botão fantasma".
- [x] **Fase 12** — Testes finais, build limpo, README final com passo a passo para ligar EVO real e e-mail real.

## Log de execução

### Fase 1 — concluída (2026-12-07)
- Monorepo pnpm criado: `apps/api` (Fastify + Prisma + Zod), `apps/web` (Next.js App Router +
  Tailwind), `packages/shared` (enums, erros padronizados, tipos EVO, schemas Zod).
- `packages/shared`: enums de dominio, `AppError`/`ERROR_CODES` (`{ error: { code, message } }`),
  tipos EVO (`evo-types.ts`) e schemas Zod de auth/booking/checkout/management.
- `apps/api`: `env.ts` (validação de ambiente com Zod), `app.ts` (Fastify + CORS + cookies +
  Swagger em `/docs` + error handler padronizado + 404 padronizado), `server.ts`, schema Prisma
  provisório (será substituído na Fase 2), teste de `/health` e 404 passando.
- `apps/web`: Next.js 14 App Router + Tailwind com as cores provisórias da seção 7 do CLAUDE.md,
  página inicial com os 4 acessos (aluno, professor, gestão, experimental).
- ESLint (flat config, typescript-eslint) em `shared`/`api`, `next lint` em `web`, Prettier na raiz.
- `pnpm install && pnpm typecheck && pnpm lint && pnpm --filter @cycle-club/shared test &&
  pnpm --filter @cycle-club/api test && pnpm build` — tudo passando.
- Decisões tomadas: ver `DECISIONS.md`.

### Fase 2 — concluída (2026-12-07)
- Schema Prisma completo (36 modelos) em `apps/api/prisma/schema.prisma`: unidade/multi-unidade,
  alunos, equipe (professor/admin/financeiro), 2FA/sessão/auditoria, modalidades, bikes numeradas,
  agenda (`ClassSession`), reservas, lista de espera, avaliações, prospects/indicação, catálogo
  unificado de produtos, carrinho/cupom/venda/recebível, fitcoins/marcos, ajustes/substituição de
  horário, avaliação física/treino, e-mail (caixa dev + textos editáveis)/push/webhook/jobs,
  configurações. Duas migrações aplicadas (`prisma migrate dev`).
- `apps/api/src/lib/datetime.ts`: utilitário de fuso `America/Sao_Paulo` (via `date-fns-tz`), com
  testes. `apps/api/src/lib/password.ts` (bcrypt) e `apps/api/src/lib/prisma.ts` (client singleton).
- `apps/api/prisma/seed.ts` + `seed-data.ts`: popula o banco com 1 unidade, 4 modalidades, 20 bikes
  (1 em manutenção), 8 usuários de equipe (6 professores + admin + financeiro), 8 produtos (5
  pacotes de crédito + 3 planos mensais), 1.215 aulas (grade completa nos próximos 14 dias +
  histórico reduzido de 12 meses), 120 alunos com cenários garantidos (perto da 100ª aula,
  aniversariantes da semana, sumidos há 15/30 dias, novatos), ~6.900 reservas, ~2.000 avaliações,
  ~5.900 lançamentos de fitcoins, marcos atingidos, vendas/recebíveis/cupons, prospects/indicações,
  avaliações físicas/treinos e exemplos de e-mail/webhook/job.
- Logins de teste documentados no `README.md`.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando.
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 2").

### Fase 3 — concluída (2026-12-07)
- `apps/api/src/evo/evo-client.ts`: interface `EvoClient` com todos os métodos da seção 5 do
  CLAUDE.md (autenticação, agenda/reservas, prospecção, planos/pacotes, carrinho/venda/cupom,
  financeiro, fitcoins/avaliação física/treino, push/equipe/webhook) — cada método documentado
  com o endpoint real do EVO que representa. `updateSchedule` propositalmente lança erro (TODO
  documentado) — a regra fica na tabela `ScheduleAdjustment`, nunca passa pelo EvoClient.
- `mock-evo-client.ts`: implementação completa rodando contra o Prisma (é o que roda hoje).
  Cobre autenticação, reserva/cancelamento/presença com todas as validações (bike em manutenção,
  conflito de bike, lotação), prospecção, planos, carrinho/venda/cupom/Pix (simulado), financeiro
  (recebíveis/inadimplentes/ativos/não renovados), fitcoins com histórico, avaliação física/treino,
  push e equipe.
- `http-evo-client.ts`: implementação real (Basic Auth com `EVO_DNS`/`EVO_SECRET_KEY`), pronta mas
  desligada — só é instanciada quando `EVO_MODE=live`. Usa `cache.ts` (TTL em memória) para agenda,
  catálogo e dados do aluno, invalidando no que muda.
- `mappers.ts`: converte o JSON cru do EVO para os nossos tipos, com `// TODO: conferir campo real
  do EVO` em todo campo cujo nome é suposição (sem acesso à documentação completa ainda).
- `evo/index.ts`: fábrica `getEvoClient()` — único ponto de acesso ao EVO usado pelo resto do app;
  troca de implementação depende só de `EVO_MODE`.
- IDs dinâmicos do EVO (reserva, venda, carrinho, recebível, avaliação física, treino, prospect)
  tratados como `string` nos tipos compartilhados (nosso `cuid`); IDs estáveis (aluno, atividade,
  funcionário/professor, configuração de horário) continuam `number`, espelhando o EVO real.
  `StaffUser.evoEmployeeId` e `ClassSession.evoConfigurationId` adicionados ao schema para isso.
- 12 testes de integração cobrindo autenticação, reserva/conflito/lotação/cancelamento, presença,
  fitcoins e cupom válido/expirado, rodando contra um banco SQLite de teste migrado automaticamente
  (`global-setup.ts` roda `prisma migrate deploy` antes da suíte).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando.
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 3").

### Fase 4 — concluída (2026-12-08)
- `apps/api/src/mailer/`: interface `Mailer` + `DevMailer` (grava em `EmailMessage`, roda hoje) +
  `ResendMailer` (pronta, desligada) + `renderTemplate()` (busca o texto editável em
  `EmailTemplateText` e troca os `{{placeholders}}`) + fábrica `getMailer()`. Adiantado da Fase 10
  porque o 2FA da Fase 4 depende de enviar e-mail — ver DECISIONS.md.
- `apps/api/src/modules/auth/`: `twofactor.ts` (código de 6 dígitos), `auth.service.ts`
  (`startAlunoLogin` via `EvoClient.authenticateMember`, `startStaffLogin` com restrição de papel,
  `verifyTwoFactor` com limite de 5 tentativas e expiração de 10 min, `logout`, `loadSession`,
  `requestAlunoPasswordReset` via `EvoClient.resetPassword`), `session.ts` (cookie assinado
  httpOnly guardando só o id da `Session`; `requireAuth(papeis?)` — todo `memberId`/`staffId` usado
  pelo resto da API vem exclusivamente da sessão, nunca do que o navegador manda).
- Rotas: `POST /auth/aluno/login`, `/auth/professor/login`, `/auth/gestao/login` (restrito a
  admin/financeiro), `/auth/aluno/esqueci-senha`, `/auth/verificar-2fa`, `/auth/reenviar-2fa`,
  `/auth/logout`, `GET /auth/me`.
- `modules/audit/audit.service.ts`: `logAudit(...)` grava em `AuditLog`; já em uso no login/logout.
- 23 testes de integração (12 do EvoClient + 11 novos de auth) cobrindo senha errada, login
  completo com 2FA, bloqueio após 5 tentativas erradas, e restrição de papel entre professor/gestão.
- Dois bugs reais encontrados e corrigidos via teste/smoke test manual contra o banco seedado (ver
  DECISIONS.md): ordem de registro do `setErrorHandler` do Fastify, e import dinâmico de
  `bcryptjs` que só funcionava sob o Vitest.
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando. Fluxo completo validado
  manualmente contra o `dev.db` seedado (aluno, professor e admin).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 4").

### Fase 5 — concluída (2026-12-08)
- `modules/agenda/agenda.service.ts`: `listarAgenda` (combina `EvoClient.getSchedule` com tema/
  playlist locais), `getMapaSala` (20 bikes, status livre/ocupada/manutenção/minha, bike favorita
  pré-selecionada via `computeFavoriteSpot`).
- `modules/agenda/booking.service.ts`: `criarReserva` (escolhe automaticamente plano ilimitado ou
  pacote de crédito mais próximo de vencer, ou um pacote específico via `pacoteId`; desconta
  crédito só depois do `EvoClient.book` confirmar), `cancelarReserva` (prazo configurável via
  `Settings.cancellationHours`; devolve crédito dentro do prazo, perde fora), `entrarListaEspera`/
  `confirmarVagaListaEspera` (só entra se a aula estiver lotada; cancelamento convoca o primeiro
  da fila automaticamente), `repetirReserva` (reserva nas próximas N semanas no mesmo
  horário/atividade, pulando lotadas sem abortar as demais), `trazerAmigo` (cria prospect no EVO +
  reserva de convidado, sem consumir crédito do anfitrião).
- E-mails transacionais (confirmação/cancelamento de reserva, convocação da lista de espera)
  disparados na hora, reaproveitando o `Mailer` da Fase 4 — ver DECISIONS.md sobre o porquê de não
  esperar os jobs da Fase 10 para isso.
- Rotas em `agenda.routes.ts`, todas exigindo papel `ALUNO`; `memberId` sempre vem da sessão.
- 8 novos testes de integração (sem crédito, reserva com desconto, cancelamento dentro/fora do
  prazo, lista de espera completa, repetir pulando lotada, trazer amigo, agenda + mapa da sala).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando (33 testes no total).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 5").

### Fase 6 — concluída (2026-12-08)
- `modules/checkout/catalog.service.ts`: catálogo de produtos ativos (pacotes/planos/eventos).
- `cart.service.ts`: carrinho único "ABERTO" por aluno, itens, cupom (percentual ou valor fixo,
  validado via `EvoClient.verifyVoucher`, com suporte a cupom restrito a um único aluno).
- `checkout.service.ts`: `finalizarCompra` chama `EvoClient.createSale` (cartão aprova na hora;
  Pix fica `PENDENTE` com QR code simulado); compra de ingresso de evento especial cria a reserva
  automaticamente na `ClassSession` do evento.
- `membership.service.ts`: `meusPlanos` (histórico + ativo) e `pedirSuspensao` (via
  `EvoClient.requestSuspension`).
- `special-events.service.ts` + rotas `/gestao/eventos-especiais`: gestão cria evento especial
  (gera `ClassSession` + `Product` + `SpecialEvent`), vendido pelo mesmo checkout do aluno.
- 6 novos testes de integração (carrinho, cupom, cartão aprovado na hora, Pix pendente com QR,
  compra de evento cria reserva, pedido de suspensão).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando (37 testes no total).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 6").

### Fase 7 — concluída (2026-12-08)
- `modules/student/`: `historico.service.ts` (todas as aulas com status/avaliação),
  `stats.service.ts` (aulas por mês últimos 12 meses, modalidade/professor/horário favoritos,
  total de horas), `achievements.service.ts` (marcos 10/50/100/250/500/1000 + sequência de
  semanas consecutivas com aula), `ranking.service.ts` (ranking do mês, só quem optou por
  aparecer), `points.service.ts` (resgata fitcoins por cupom via `EvoClient.getFitcoins`/
  `addFitcoins`), `referral.service.ts` (link/código pessoal; recompensa automática na primeira
  compra do indicado), `reviews.service.ts` (avaliação única por aula, só depois de presença),
  `ics.service.ts` (gera `.ics` da reserva), `fitness.service.ts` (avaliação física e treinos via
  EvoClient), `experimental.service.ts` + rotas públicas (sem login) para agendar aula
  experimental, criando prospect no EVO.
- `finalizarCompraSchema` ganhou `codigoIndicacao` opcional para a recompensa de indicação.
- 8 novos testes de integração (histórico+avaliação, estatísticas, conquistas, ranking, pontos,
  indicação recompensada, `.ics`, aula experimental pública).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando (45 testes no total).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 7").

### Fase 8 — concluída (2026-12-08)
- `modules/teacher/`: `classes.service.ts` (`minhasTurmas` inclui aulas assumidas por substituição;
  `assertTeacherOwnsSession` protege todas as rotas do professor), `live-roster.service.ts` (lista
  ao vivo com etiquetas novato/aniversário hoje/marco hoje), `attendance.service.ts` (marcar
  presença dá pontos via `EvoClient.addFitcoins` e, no marco certo, cria `MilestoneAward` + envia
  e-mail de parabéns — é aqui, na marcação de presença, que esse efeito colateral acontece, não no
  momento da reserva), `schedule-adjustment.service.ts`/`substitution.service.ts` (pedidos ficam
  `PENDENTE` até a gestão aprovar na Fase 9), `theme.service.ts` (tema/playlist só na própria
  aula), `performance.service.ts` (lotação média e avaliação média por mês).
- 8 novos testes de integração (turmas próprias vs. substituição, etiquetas da lista ao vivo,
  presença com marco de 10 aulas + e-mail, bloqueio de aula de outro professor, ajuste/substituição
  pendentes, tema/playlist, desempenho mensal).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando (53 testes no total).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 8").

### Fase 9 — concluída (2026-12-08)
- `modules/management/`: `dashboard.service.ts` (painel: receita do mês, aulas de hoje, lotação
  média, alunos ativos, novos alunos, alertas de aulas vazias/inadimplentes/sumidos).
- Relatórios com filtro de período (`resolvePeriodo`, padrão mês atual) e exportação Excel
  (`excel.ts`, genérico com `exceljs`): `reports-occupancy.service.ts` (painel de lotação por
  dia/hora/modalidade/professor, mapa de uso da sala, comparativo de modalidades),
  `reports-financial.service.ts` (financeiro com receita por mês/método/tipo de produto, exportação;
  pagos/inadimplentes, exportação; previsão de receita pelos planos ativos),
  `reports-students.service.ts` (quem não renovou via `EvoClient.getNotRenewed`, alunos sumidos com
  "enviar cupom de volta", funil da aula experimental), `reports-teachers.service.ts` (desempenho de
  todos os professores da unidade).
- Operação: `bikes.service.ts` (manutenção/liberar), `coupons.service.ts` (CRUD, código único por
  unidade), `approvals.service.ts` (aprovar/rejeitar ajuste de horário aplica a nova data/hora de
  verdade na aula; aprovar substituição define o professor substituto), `settings.service.ts`
  (prazo de cancelamento, pontos por aula, dias para sumido, textos de e-mail editáveis,
  liga/desliga automações), `staff.service.ts` (CRUD de professores/gestão), `broadcast-email.service.ts`
  (disparo para grupo com pré-visualização e histórico).
- Toda ação de gestão grava `AuditLog` via `logAudit` (histórico de alterações, `GET /gestao/auditoria`).
- `financeiro` só acessa painel + relatórios (`GESTAO_ROLES`); operação (bikes, cupons, aprovações,
  configurações, equipe, disparo) é só `ADMIN`.
- 15 novos testes de integração. `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo
  passando (68 testes no total).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 9").

### Fase 10 — concluída (2026-12-08)
- `apps/api/src/jobs/`: `job-runner.ts` (`runJob` grava início/fim/erro em `Job`, respeita
  `Settings.automationsEnabled`; `jaEnviadoRecentemente` evita reenviar o mesmo e-mail) + as 9
  automações da seção 6.4: `lembrete-aula`, `lista-espera-expiracao`, `carrinho-abandonado`,
  `creditos-vencendo`, `reativacao-sumidos`, `sequencia-pos-experimental`, `aniversario`,
  `relatorio-mensal`, `sincronizacao`. `scheduler.ts` agenda todas com `node-cron`, chamado só pelo
  `server.ts` (nunca em teste — os jobs são testados chamando a função direto).
- `modules/webhooks/`: `POST /webhooks/evo` (rota real, para quando `EVO_MODE=live`) processa
  `CADASTRO`/`VENDA`/`PRESENCA`/`RESERVA`; `VENDA` com `idSale` de uma venda Pix `PENDENTE` confirma
  o pagamento e cria o plano/pacote que tinha ficado pendente.
- `modules/management/dev.routes.ts`: caixa de e-mails, simulador de webhooks e status dos jobs —
  todas retornam 404 fora de `NODE_ENV=development` (seção 6.3.20).
- 2 bugs reais de múltiplas unidades corrigidos (ver DECISIONS.md): `jobLembreteAula` e
  `jobReativacaoSumidos` liam `Settings` com `findFirst()` sem filtrar por unidade — funcionava por
  acaso com 1 unidade só, mas processava a unidade errada em testes com várias.
- 12 novos testes de integração (cada job, os 2 ramos principais do webhook, e o 404 das rotas dev).
- `pnpm typecheck && pnpm lint && pnpm test && pnpm build` — tudo passando (81 testes no total).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 10").

**Backend completo.** Todas as 10 fases de API (1 a 10) do CLAUDE.md estão prontas e testadas.
Faltam a Fase 11 (front-end de todas as telas) e a Fase 12 (testes finais, build, README final).

### Fase 11 — concluída (2026-12-08)
- Antes do front, completou-se um gap do backend: faltavam rotas `/exportar` em 8 dos 10
  relatórios (só financeiro e pagamentos tinham) e faltava `GET /professor/colegas` (para o
  professor escolher substituto) — ver DECISIONS.md.
- `apps/web/lib/`: `api.ts` (cliente fetch com cookies, erros padronizados), `format.ts`,
  `useApiData.ts` (hook padrão de carregando/erro/sucesso), `session-context.tsx` (sessão via
  `/auth/me`).
- `apps/web/components/ui/`: Button, Card, Input/Select/Textarea, Feedback (Spinner/EmptyState/
  ErrorState/Badge/Alert), ConfirmDialog (confirmação antes de ação destrutiva), Modal, PageHeader.
- `apps/web/components/auth/`: `LoginFlow` (senha + 2FA) e `AuthCard`, reaproveitados pelos 3 logins.
- `apps/web/components/layout/`: `RoleGuard` (protege rota por papel, redireciona pro login certo),
  `AppShell` (menu lateral por perfil + sair).
- **43 páginas**: público (`/`, `/experimental`), aluno (15, incluindo login/esqueci-senha),
  professor (6, incluindo login), gestão (21: login + painel + 10 relatórios com exportação
  Excel + 9 telas de operação, incluindo "Dev").
- Nenhum botão sem ação: toda tela trata carregando/vazio/erro/sucesso; toda ação destrutiva
  (cancelar reserva, desativar cupom/usuário, colocar bike em manutenção) pede confirmação.
- **Bug real de build corrigido**: todos os imports relativos usavam extensão `.js` (convenção da
  API, que tem `"type":"module"`) — o `tsc`/`next lint` aceitam isso (resolução "bundler"), mas o
  webpack do `next build` não resolve `.js` apontando para `.ts/.tsx`. Corrigido removendo a
  extensão de todos os imports relativos do front (`apps/web` não é um módulo ESM Node).
- Smoke test manual ponta a ponta (API real + seed real) confirmou o formato de todas as respostas
  usadas pelo front, para os 3 perfis + público — nenhuma divergência de schema encontrada.
- `pnpm typecheck && pnpm lint && pnpm build` — tudo passando (45 páginas geradas).
- Decisões tomadas: ver `DECISIONS.md` (seção "Fase 11").

### Fase 12 — concluída (2026-12-08)
- Rodado do zero, exatamente como a seção 8 do CLAUDE.md pede: `pnpm install && pnpm seed &&
  pnpm test && pnpm build` — tudo passando (81 testes, 45 páginas do front geradas).
- README com o passo a passo completo e definitivo para ligar o EVO real (`EVO_MODE=live`,
  incluindo registrar o webhook e alinhar o catálogo de produtos pelo `evoMembershipId`) e o
  e-mail real (`MAIL_MODE=resend` via Resend), nenhum dos dois exigindo mudança de código em
  nenhum outro lugar do sistema — só a troca de variável de ambiente.
- Nenhuma decisão nova nesta fase — era só validação e documentação do que já estava pronto.

---

## Resumo final (ao terminar a Fase 12)

### O que ficou pronto
As 12 fases do plano (seção 9 do CLAUDE.md) estão completas: backend completo (autenticação de
3 perfis com 2FA, agenda/reservas/lista de espera/mapa da sala, checkout com carrinho/cupom/Pix/
cartão, toda a área do aluno, toda a área do professor, toda a área de gestão com os 10 relatórios
exportáveis em Excel, as 9 automações agendadas, webhooks com simulador de dev) e o front funcional
das 43 telas (público, aluno, professor, gestão), tudo cobrindo a "regra de ouro": nenhum botão sem
ação. A integração com o EVO está pronta nos dois modos (`mock`, rodando hoje, e `live`, escrita e
testável assim que as credenciais chegarem) por trás de uma única interface (`EvoClient`), e o
Mailer da mesma forma (`DevMailer` hoje, `ResendMailer` pronto). 81 testes automatizados (Vitest)
cobrem reserva/cancelamento com prazo, lista de espera, cupons, pontos, marcos, permissão por
perfil, cálculo de cada relatório e cada automação — ver `apps/api/src/**/*.test.ts`.

### O que ficou como TODO dependente do EVO real
- **Nomes de campo exatos** em `apps/api/src/evo/mappers.ts` — são a melhor suposição possível sem
  acesso à documentação completa da API do EVO nesta rodada; cada suposição tem um
  `// TODO: conferir campo real do EVO` e precisa ser revisada no primeiro teste com credenciais
  de verdade (ver o passo a passo no README).
- **Tokenização de cartão de crédito**: o mock simula aprovação instantânea; o modo live precisa
  seguir o fluxo de tokenização do gateway de pagamento do EVO (nunca guardamos dado de cartão).
- **`EvoClient.updateSchedule`**: propositalmente não implementado (lança erro nas duas
  implementações) — não há confirmação de que o EVO tenha um endpoint equivalente ao "ajuste de
  horário pedido pelo professor"; a regra vive inteiramente na nossa tabela `ScheduleAdjustment`.
- **Formato real do payload de webhook do EVO**: `POST /webhooks/evo` já processa `CADASTRO`,
  `VENDA` e `PRESENCA` com os campos mais prováveis, mas `RESERVA` só registra o evento — falta um
  exemplo de payload real para saber se precisa espelhar reservas feitas fora da nossa plataforma.
- **Catálogo de produtos**: `Product.evoMembershipId` precisa apontar para os ids reais das
  memberships cadastradas no EVO (hoje usa ids fictícios do seed).

### Decisões mais importantes (lista completa em `DECISIONS.md`)
- **EVO e Mailer por trás de uma interface só** (`EvoClient`, `Mailer`), trocados só por variável
  de ambiente (`EVO_MODE`, `MAIL_MODE`) — nenhum outro código do sistema precisa saber qual
  implementação está rodando.
- **Enums como `String`** no schema Prisma (não `enum` nativo) e **valores monetários em
  centavos** — compatibilidade com PostgreSQL e sem erro de ponto flutuante.
- **Catálogo de comércio unificado** (`Product`: pacotes, planos e eventos especiais na mesma
  tabela) e **evento especial reaproveitando `ClassSession`** — evita duplicar a lógica de
  capacidade/reserva/mapa da sala.
- **Pontos/fitcoins e marco de aulas creditados no momento da presença** (não da reserva) — é o
  único momento em que "presença confirmada" existe de fato no sistema.
- **Automações com densidade de teste reduzida no seed** (grade completa só nos próximos 14 dias;
  histórico de 12 meses com 3 dos 8 horários/dia) para o seed terminar em segundos.
- **Mailer adiantado da Fase 10 para a Fase 4** porque o 2FA depende de enviar e-mail — construído
  uma vez, reaproveitado por todas as automações depois.
- Dois bugs reais de múltiplas unidades (`Settings.findFirst()` sem escopo) e um bug real de build
  do front (imports relativos com extensão `.js`, que o `tsc` aceita mas o webpack não) foram
  encontrados e corrigidos durante o desenvolvimento — ambos documentados em `DECISIONS.md` como
  lição para qualquer código novo.

**Para continuar depois de uma pausa:** leia este arquivo e o `DECISIONS.md` primeiro (como a
seção 3 do CLAUDE.md pede) — mas a esta altura não há nada pendente: as 12 fases estão prontas.
