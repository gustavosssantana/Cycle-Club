# Projeto Cycle Club — Plataforma (back-end completo + front funcional)

Você está construindo, do zero e sozinho, a plataforma da **Cycle Club** (estúdio de bike indoor, HIIT, Bootcamp e Gym da Overall Academia de Esportes). Quem desenvolve é a **Linka**.

Esta sessão vai rodar por horas sem ninguém olhando. **Não pare para perguntar nada.** Quando houver dúvida, tome a decisão mais razoável, registre em `DECISIONS.md` e siga em frente.

---

## 1. Objetivo desta rodada

1. **Back-end completo**, com toda a regra de negócio, todas as automações e todos os relatórios descritos abaixo.
2. **Front-end funcional e limpo** (sem capricho visual: o design bonito vem depois), cobrindo todas as telas, para testar tudo clicando.
3. **Integração com o EVO preparada, mas simulada.** Ainda NÃO temos as credenciais da API do EVO. Tudo que viria do EVO passa por uma camada `EvoClient` com duas implementações:
   - `MockEvoClient`: dados falsos realistas, guardados no banco local. **É o que roda agora.**
   - `HttpEvoClient`: chamadas reais à API do EVO, escritas e prontas, mas desligadas. Quando chegarem as chaves, basta trocar `EVO_MODE=mock` para `EVO_MODE=live` no `.env`.
4. **Fora desta rodada:** site institucional (home, modalidades, FAQ etc.), app de celular, PWA e endurecimento de segurança avançado. Faça só a segurança básica e correta (senhas com hash, sessões seguras, checagem de permissão por perfil, validação de entrada).

**Regra de ouro: nenhum botão fantasma.** Todo botão, link ou menu que existir na tela tem que funcionar de ponta a ponta. Se não der para implementar algo, não coloque o botão: registre em `DECISIONS.md`.

---

## 2. Stack (use exatamente esta)

- **Monorepo** com `pnpm` workspaces (se `pnpm` não existir, instale com `npm i -g pnpm`).
  - `apps/api`: Node.js 22 + TypeScript + **Fastify** + **Prisma** + **Zod**.
  - `apps/web`: **Next.js** (App Router) + TypeScript + Tailwind, consumindo a API.
  - `packages/shared`: tipos e schemas Zod compartilhados.
- **Banco:** SQLite em desenvolvimento (arquivo local, sem Docker), com o schema Prisma compatível com PostgreSQL para produção. O cliente tem servidor próprio, então nada pode depender de serviço pago da nuvem.
- **Jobs e automações:** agendador dentro da própria API (`node-cron`) + tabela `Job` no banco para fila e histórico. Sem Redis.
- **E-mail:** interface `Mailer` com:
  - `DevMailer`: grava os e-mails no banco e mostra numa tela "Caixa de e-mails (dev)" na gestão. **É o que roda agora.**
  - `ResendMailer`: pronto, desligado, ativado por `MAIL_MODE=resend`.
- **Testes:** Vitest. Testes de unidade para regra de negócio e testes de integração das rotas principais.
- Todo texto que o usuário vê fica em **português do Brasil**. Datas no fuso `America/Sao_Paulo`. Valores em R$.

---

## 3. Como trabalhar (obrigatório)

1. Antes de começar, crie `PROGRESS.md` com a lista de fases da seção 9 em formato checklist. Marque cada item ao concluir.
2. Rode `git init` no começo. **Faça um commit ao fim de cada fase**, com mensagem clara em português.
3. Ao fim de cada fase, rode **typecheck, lint e testes**. Só avance com tudo passando. Se algo quebrar, conserte antes de seguir.
4. Se a sessão for interrompida e retomada, **leia `PROGRESS.md` e `DECISIONS.md` primeiro** e continue de onde parou. Nunca recomece do zero.
5. Mantenha um `README.md` sempre atualizado: como instalar, rodar (`pnpm dev`), popular dados (`pnpm seed`) e testar, além dos logins de teste de cada perfil.
6. Crie `.env.example` com todas as variáveis, sem valores reais: `DATABASE_URL`, `SESSION_SECRET`, `EVO_MODE`, `EVO_DNS`, `EVO_SECRET_KEY`, `EVO_BASE_URL=https://evo-integracao-api.w12app.com.br`, `MAIL_MODE`, `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL`.
7. **Nunca** coloque credenciais reais em nenhum arquivo. Nunca faça chamadas de rede para o EVO nesta rodada.
8. Prefira terminar funcionalidades por completo, em vez de deixar várias pela metade.

---

## 4. Perfis de acesso

| Perfil | Como entra | O que vê |
|---|---|---|
| **Aluno** | E-mail e senha do EVO (via `EvoClient.authenticateMember`) + código de 6 dígitos por e-mail (2FA) | Área do aluno |
| **Professor** | Conta local criada pela gestão + 2FA por e-mail | Área do professor (só as próprias turmas) |
| **Gestão** | Conta local + 2FA por e-mail. Papéis: `admin` e `financeiro` | Área de gestão. `financeiro` vê só a parte financeira e os relatórios |

- Toda rota da API checa o perfil e **o dono do dado**. O `idMember` do aluno vem **sempre da sessão**, nunca do que o navegador manda.
- Recuperação de senha do aluno: chama `EvoClient.resetPassword`.
- Código 2FA: 6 dígitos, expira em 10 minutos, máximo 5 tentativas, guardado com hash.

---

## 5. Camada EVO (`apps/api/src/evo/`)

Crie a interface `EvoClient` com os métodos abaixo. `HttpEvoClient` usa Basic Auth (usuário = `EVO_DNS`, senha = `EVO_SECRET_KEY`) e mapeia para estes endpoints reais da API EVO (`https://evo-integracao-api.w12app.com.br`):

| Método | Endpoint EVO |
|---|---|
| `authenticateMember(email, senha)` | `POST /api/v1/members/auth` |
| `resetPassword(email)` | `GET /api/v1/members/resetPassword` |
| `getMember(id)` / `listMembers()` | `GET /api/v2/members/{id}` · `GET /api/v2/members` |
| `listActivities()` | `GET /api/v1/activities` |
| `getSchedule(filtros)` | `GET /api/v1/activities/schedule` |
| `getSessionDetail(...)` | `GET /api/v1/activities/schedule/detail` |
| `listUnavailableSpots(idConfiguration, date)` | `GET /api/v1/activities/list-unavailable-spots` |
| `book(idConfiguration, date, slotNumber, idMember)` | `POST /api/v2/activities/booking` |
| `cancelBooking(...)` | `DELETE /api/v2/activities/booking` |
| `setAttendance(status, ...)` | `POST /api/v2/activities/booking/change-status` (0 presente, 1 falta, 2 falta justificada) |
| `getMemberSessions(idMember)` | `GET /api/v2/activities/member/sessions` |
| `createExperimentalClass(...)` | `POST /api/v1/activities/schedule/experimental-class` |
| `createProspect(...)` / `listProspects()` | `POST /api/v1/prospects` · `GET /api/v1/prospects` |
| `listMemberships()` | `GET /api/v3/membership` |
| `getMemberMemberships(idMember)` | `GET /api/v3/membermembership` |
| `requestSuspension(...)` | `POST /api/v1/membermembership/suspension` |
| `listServices()` | `GET /api/v1/service` |
| `createSale(...)` / `listSales()` | `POST /api/v2/sales` · `GET /api/v2/sales` |
| `getCart` / `createCart` / `forfeitCart` | `/api/v1/carts` |
| `getPixQrCode(...)` | `GET /api/v1/pix/qr-code` |
| `verifyVoucher(code)` / `createVoucher(...)` | `POST /api/v1/voucher/voucher-verify` · `POST /api/v2/voucher` |
| `getReceivables(...)` / `getDebtors()` | `GET /api/v1/receivables` · `GET /api/v1/receivables/debtors` |
| `getActiveClients()` / `getNotRenewed()` | `GET /api/v2/management/activeclients` · `GET /api/v2/management/not-renewed` |
| `getFitcoins` / `addFitcoins` | `GET` / `PUT /api/v1/members/fitcoins` |
| `getFitnessAssessments(idMember)` | `GET /api/v2/fitness-assessment` |
| `getWorkouts(idMember)` | `GET /api/v2/workout/default-client-workout` |
| `sendPush(idMember, msg)` | `POST /api/v1/members/push` |
| `listEmployees()` | `GET /api/v2/employees` |
| `registerWebhook(...)` | `POST /api/v1/webhook` |

- Onde o formato exato do retorno não for conhecido, defina tipos próprios em `packages/shared` e faça o `HttpEvoClient` **converter** o retorno do EVO para esses tipos, em um único arquivo de mapeamento (`evo/mappers.ts`) com comentários `// TODO: conferir campo real do EVO`.
- O **ajuste de horários pelo professor** pode não existir na API do EVO. Implemente a regra no nosso banco (tabela de ajustes) e deixe `EvoClient.updateSchedule` com `// TODO` documentado em `DECISIONS.md`.
- **Webhooks:** crie a rota `POST /webhooks/evo` que recebe eventos (reserva, venda, presença, cadastro) e atualiza o cache local. No modo mock, crie um "simulador de webhooks" na gestão (dev) para disparar eventos manualmente.
- **Cache:** guarde agenda e dados do aluno em cache com tempo de expiração, para não consultar o EVO a cada clique (a API do EVO pode ser cobrada por uso).

### Dados falsos (`pnpm seed`)
- 4 modalidades: Bike (Cycle), HIIT, Bootcamp, Gym.
- 6 professores, ~120 alunos com histórico de 12 meses de aulas (incluindo alunos perto da 100ª aula, aniversariantes nesta semana e alunos sumidos há 15 e 30 dias).
- Grade semanal de 06:00 às 21:00, sala de bike com **20 bikes numeradas** num layout de 4 fileiras de 5.
- Pacotes de crédito (experimental, 1, 5, 10, 20) e 3 planos mensais. Use valores fictícios e deixe claro no seed que são de teste.
- Vendas, pagamentos em aberto, cupons e avaliações espalhados pelos últimos meses, para que todos os relatórios tenham números.
- Logins de teste: 1 aluno, 1 professor, 1 admin e 1 financeiro (listados no README). Em dev, o código 2FA também aparece na "Caixa de e-mails (dev)".

---

## 6. Funcionalidades

### 6.1 Área do aluno
1. **Login** com 2FA, recuperação de senha e sair.
2. **Agenda:** por dia e por modalidade, com professor, horário, duração, vagas e status (disponível, lotada, finalizada, reservada).
3. **Mapa da sala:** grade visual das bikes. Ocupadas, livres, em manutenção e a do próprio aluno com aparências diferentes. O aluno escolhe a bike e reserva.
4. **Bike favorita:** calculada pelo histórico e pré-selecionada se estiver livre.
5. **Reserva com créditos:** desconta crédito ou usa o plano. Sem crédito, oferece comprar.
6. **Cancelamento** com a regra de antecedência configurável pela gestão (padrão: 2 horas). Fora do prazo, avisa que perde o crédito.
7. **Lista de espera:** entra na fila quando lota. Quando abre vaga, o primeiro é avisado (ver automações).
8. **Repetir reserva:** reserva a mesma aula, no mesmo horário e bike, toda semana por N semanas, pulando as lotadas e mostrando o resultado.
9. **Trazer um amigo:** reserva a bike ao lado para um convidado (nome, e-mail, telefone). O convidado vira prospect no EVO e recebe e-mail.
10. **Comprar créditos e planos:** carrinho, cupom de desconto, Pix (QR code) e cartão (no mock, simule a aprovação; no live, use o fluxo de tokenização do gateway do EVO, sem guardar dado de cartão).
11. **Meus planos:** plano ativo, validade, créditos restantes por pacote e botão "pedir suspensão".
12. **Histórico:** todas as aulas, com presença, falta e cancelamento.
13. **Estatísticas pessoais:** aulas por mês (gráfico), modalidade, professor e horário favoritos, total de horas.
14. **Conquistas:** marcos de 10ª, 50ª, 100ª, 250ª, 500ª e 1000ª aula, sequência de semanas seguidas com pelo menos 1 aula, e selos no perfil.
15. **Ranking do mês:** quem mais fez aulas. O aluno escolhe se aparece (padrão: não aparece).
16. **Pontos:** cada aula com presença vale pontos (configurável). Os pontos viram cupom de desconto. Use fitcoins do EVO via `EvoClient`.
17. **Indique um amigo:** link e código pessoal. Quando o indicado faz a primeira compra, quem indicou recebe um cupom.
18. **Avaliação da aula:** depois da aula, nota de 1 a 5 e comentário opcional, uma vez por aula.
19. **Adicionar ao calendário:** gera arquivo `.ics` da reserva.
20. **Avaliação física:** mostra as bioimpedâncias do EVO.
21. **Treinos do Gym:** mostra o treino do aluno vindo do EVO.
22. **Aula experimental (público, sem login):** página para agendar a experimental. Cria prospect e reserva.

### 6.2 Área do professor
1. **Minhas turmas:** agenda só das aulas dele.
2. **Lista da aula ao vivo:** alunos com a bike de cada um, e etiquetas "novato" (até 3 aulas), "aniversário hoje" e "marco hoje" (ex.: 100ª aula).
3. **Presença com um toque:** presente ou falta por aluno, enviado ao EVO.
4. **Ajuste de horário:** o professor propõe mudança e a gestão aprova.
5. **Pedido de substituição:** o professor pede para outro professor assumir a aula, e a gestão aprova.
6. **Tema e playlist da aula:** texto do tema + link de playlist, exibidos ao aluno na reserva.
7. **Meu desempenho:** lotação média das aulas e média das avaliações, por mês.

### 6.3 Área de gestão
**Painel inicial:** receita do mês, aulas de hoje, lotação média, alunos ativos, novos alunos e alertas (aulas vazias, inadimplentes, alunos sumidos).

**Relatórios** (todos com filtro de período e botão **Exportar Excel** funcionando, via `exceljs`):
1. **Painel de lotação:** ocupação por horário, dia da semana, modalidade e professor (mapa de calor).
2. **Mapa de uso da sala:** quais bikes são mais escolhidas.
3. **Financeiro:** receita do mês e comparação com meses anteriores, vendas por Pix e por cartão, créditos e planos vendidos.
4. **Quem pagou e quem está em aberto (inadimplentes).**
5. **Previsão de receita:** próximos 3 meses pelos planos ativos.
6. **Quem não renovou.**
7. **Alunos sumidos:** sem aula há 15 ou 30 dias, com botão "enviar cupom de volta".
8. **Funil da aula experimental:** agendou → compareceu → comprou.
9. **Desempenho dos professores:** lotação e avaliações.
10. **Comparativo de modalidades.**

**Operação:**
11. **Bikes:** marcar bike em manutenção (sai do mapa) e liberar.
12. **Eventos especiais:** criar aula temática ou evento com ingresso pago e limite de vagas, vendido pelo mesmo checkout.
13. **Cupons:** criar, ativar e desativar, com regras de percentual ou valor, validade e limite de uso.
14. **Aprovações:** ajustes de horário e substituições pedidos pelos professores.
15. **Configurações:** prazo de cancelamento, pontos por aula, dias para "aluno sumido", textos dos e-mails automáticos e ligar/desligar cada automação.
16. **Equipe:** criar professores e usuários de gestão.
17. **Disparo de e-mails:** escrever um e-mail e enviar para todos os alunos ou para um grupo (por plano, modalidade, sumidos, aniversariantes do mês), com pré-visualização e histórico de envios.
18. **Histórico de alterações:** log de quem fez o quê e quando (auditoria) em toda ação da gestão e dos professores.
19. **Pronto para várias unidades:** todo dado tem `unitId`. Hoje existe só uma unidade, mas o modelo suporta várias (o EVO separa por `idBranch`).
20. **Dev:** caixa de e-mails, simulador de webhooks do EVO e status dos jobs, visíveis só com `NODE_ENV=development`.

### 6.4 Automações (jobs agendados, cada uma ligável/desligável)
1. **E-mails transacionais:** confirmação de reserva, cancelamento, confirmação de compra e boas-vindas.
2. **Lembrete da aula:** X horas antes (padrão: 2h).
3. **Lista de espera:** quando abre vaga, avisa o primeiro da fila, que tem 30 minutos para confirmar. Se não confirmar, passa para o próximo.
4. **Compra não finalizada:** carrinho parado há 2 horas gera um e-mail de lembrete.
5. **Créditos acabando ou vencendo:** aviso quando restar 1 crédito ou faltarem 5 dias para vencer.
6. **Reativação:** aluno sem aula há 30 dias recebe um e-mail com cupom (uma vez por período).
7. **Sequência pós-experimental:** e-mails no dia seguinte, no 3º e no 7º dia, se não comprou.
8. **Marcos e aniversário:** e-mail de parabéns (no aniversário, com cupom).
9. **Relatório mensal automático:** todo dia 1º, e-mail para os admins com receita, lotação, novos alunos e sumidos do mês anterior.
10. **Push no app do EVO:** espelha lembrete e lista de espera via `EvoClient.sendPush` (no mock, só registra).
11. **Sincronização:** atualização periódica do cache a partir do EVO, como reserva caso algum webhook falhe.

Cada execução de job fica registrada (início, fim, sucesso, erro) e aparece em "Status dos jobs".

---

## 7. Front-end (funcional, não final)

- Layout simples e limpo com Tailwind, responsivo (funciona no celular), com menus por perfil.
- Cores provisórias: fundo escuro `#0B0F1A`, destaque verde-limão `#D4F53C`, texto claro. Componentes simples e reaproveitáveis, para o redesign futuro trocar só o visual.
- Todo estado de tela tratado: carregando, vazio, erro e sucesso.
- Confirmação antes de ações destrutivas (cancelar reserva, desativar cupom).
- Nenhum botão sem ação. Nenhum link quebrado. Nenhum texto em inglês na interface.

---

## 8. Qualidade

- API documentada com OpenAPI/Swagger em `/docs`.
- Validação de toda entrada com Zod.
- Erros padronizados (`{ error: { code, message } }`) com mensagens em português.
- Testes cobrindo: reserva e cancelamento (prazos), lista de espera, cupons, pontos, marcos, regras de permissão por perfil, cálculo dos relatórios e cada automação.
- Ao final, rode tudo do zero (`pnpm install && pnpm seed && pnpm test && pnpm build`) e garanta que passa.

---

## 9. Fases (copie para o `PROGRESS.md`)

1. Estrutura do monorepo, configs, lint, testes, `.env.example`, README inicial.
2. Schema Prisma completo + seed com dados falsos realistas.
3. Camada EVO: interface, `MockEvoClient`, `HttpEvoClient`, mappers e cache.
4. Autenticação dos 3 perfis + 2FA + sessões + permissões + auditoria.
5. Agenda, mapa da sala, reservas, cancelamento, lista de espera, repetir reserva, trazer amigo.
6. Checkout: carrinho, cupons, Pix e cartão (mock), planos, eventos especiais.
7. Aluno: histórico, estatísticas, conquistas, ranking, pontos, indicação, avaliações, .ics, avaliação física, treinos, aula experimental pública.
8. Professor: turmas, lista ao vivo, presença, ajustes, substituição, tema/playlist, desempenho.
9. Gestão: painel, todos os relatórios com exportação Excel, bikes, cupons, aprovações, configurações, equipe, disparo de e-mails.
10. Automações e jobs + Mailer + webhooks + simulador + status dos jobs.
11. Front-end de todas as telas, revisão de "nenhum botão fantasma".
12. Testes finais, build limpo, README final com o passo a passo para ligar o EVO real (`EVO_MODE=live`) e o e-mail real (`MAIL_MODE=resend`).

Ao terminar a fase 12, escreva no fim do `PROGRESS.md` um resumo do que ficou pronto, o que ficou como `TODO` dependente do EVO real e as decisões mais importantes.

---

## ⚠️ REGRAS DE EXECUÇÃO CONTÍNUA (obrigatórias — o Gustavo deixa rodando sozinho, às vezes de madrugada)

Já aconteceu 2 vezes de o trabalho ficar parado por horas esperando um comando em segundo plano. Para nunca mais:

1. **Nunca fique esperando notificação de comando em segundo plano.** Não use "esperar a notificação" como forma de
   continuar. Scripts longos (`pnpm shots`, `pnpm e2e`, `pnpm test`, build, Playwright) rodam **em primeiro plano**,
   com **timeout** (no máximo 15 minutos por comando; divida em partes se precisar de mais).
2. Se precisar mesmo de algo em segundo plano (ex.: `pnpm dev`), **verifique você mesmo** o resultado (log, arquivo,
   `curl` no endereço) em poucos minutos, em vez de aguardar aviso.
3. **Comando travado ou sem saída por mais de 10 minutos = trave detectada**: encerre o processo, anote o motivo no
   arquivo de progresso, coloque timeout/correção no script e **siga em frente**.
4. Todo script do projeto que abre navegador ou servidor (`scripts/*.mjs`) deve ter **timeout global** e sempre
   **encerrar os processos que abriu** ao terminar ou falhar.
5. Ao terminar uma fase, **comece a próxima imediatamente**, sem pedir confirmação, até concluir o arquivo de tarefas
   atual (`MELHORIAS.md`, `AGENTS.md` etc.). Só pare para perguntar se for algo proibido nas regras (escrita no EVO real,
   editar `.env`, mudar a identidade visual) ou uma decisão que só o Gustavo pode tomar — nesse caso, registre a
   pergunta no arquivo de progresso e **continue com o resto** que não depende dela.
6. Antes de cada etapa demorada, salve o progresso (checklist + commit), para retomar do ponto exato se a sessão cair,
   o PC desligar ou o limite do plano acabar. Ao voltar (`continue`), leia o arquivo de progresso e siga de onde parou.
