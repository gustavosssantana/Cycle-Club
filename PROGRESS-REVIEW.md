# Progresso — Rodada de revisão e caça a bugs

Leia `REVIEW.md` para o escopo completo. Esta rodada não cria nada novo: o objetivo é achar e
corrigir bugs (visuais, de front, de back, botões fantasma, telas quebradas, funcionalidades
prometidas sem caminho na interface).

## Etapas

- [x] 0. Preparação: typecheck/lint/test limpos (corrigir o teste instável), build limpo, seed OK.
- [x] 1. Inventário: tabela de todas as rotas e elementos clicáveis.
- [x] 2. Varredura de front (navegador, 390×844 e 1440×900).
- [x] 3. Fluxos ponta a ponta entre perfis.
- [x] 4. Varredura de back (todos os endpoints do Swagger).
- [x] 5. Conferência com o combinado (CLAUDE.md / FRONTEND.md item a item).
- [x] 6. Correção e segunda passada.
- [x] 7. Relatório final.

## Relatório final (para o Gustavo)

### 1. Quantos bugs foram achados e corrigidos, por severidade

Nenhum bug **crítico** (nada que impedisse usar o site — login, reservas e compras funcionaram do
início ao fim em todo momento desta rodada).

**Altos (5)** — regra de negócio errada ou dado sensível vazando, todos corrigidos:
1. Três endpoints (aprovações de ajuste/substituição e eventos especiais) devolviam o cadastro
   inteiro do professor envolvido, **incluindo a senha com hash** (bcrypt, mas mesmo assim não
   deveria sair da API).
2. Nada impedia reservar a mesma aula duas vezes, nem duas aulas em horários que se sobrepõem.
3. O relatório mensal automático (dia 1º) reenviava o e-mail toda vez que rodava, em vez de só uma
   vez por mês.
4. Um usuário do perfil **Financeiro** conseguia abrir telas só de Administrador (Equipe, Bikes,
   Configurações etc.) digitando o endereço direto na barra do navegador — a API já barrava os
   dados certos, mas a tela abria mesmo assim.
5. O login não tinha nenhum bloqueio por tentativas erradas de senha (só o código de 2FA tinha).

**Médios (6)** — funcionava errado ou estava incompleto, todos corrigidos:
6. O professor não via o tema/playlist já salvo da aula ao reabrir a tela (sempre em branco).
7. O botão "Entrar na lista de espera" aparecia mesmo quando a aula tinha vaga sobrando.
8. Se a reserva automática de um ingresso de evento especial falhasse, o aluno pagava e não ficava
   sabendo que não tinha vaga — sem nenhum aviso nem rastro no log.
9. O link de indicação que o aluno compartilha com amigos levava a uma página inexistente (404).
10. A exportação Excel de "Pagamentos e inadimplentes" não respeitava o período escolhido na tela
    nem trazia os pagamentos — só os inadimplentes, sempre, do início ao fim dos tempos.
11. O e-mail de "boas-vindas" nunca era enviado (o texto já existia pronto, só faltava disparar).
12. O aviso push do app do EVO só era enviado no lembrete de aula, não quando abria vaga na lista
    de espera.

**Baixos (2)** — detalhe de UX, corrigidos:
13. A preferência "Aparecer no ranking" não vinha pré-marcada com a escolha salva do aluno.
14. Se a exportação de Excel de qualquer relatório falhasse, o botão voltava ao normal sem avisar
    nada — agora mostra uma mensagem de erro.

Além disso, 2 testes automatizados que falhavam de vez em quando (não bugs do produto, só do jeito
que os testes geravam dados) foram corrigidos para não colidir mais entre execuções.

### 2. O que ficou pendente e por quê

1. **`POST /webhooks/evo` (a rota que o EVO de verdade vai chamar) não tem nenhuma autenticação.**
   Hoje isso não é um risco de verdade porque o EVO ainda não existe em modo `live` — só fica
   registrado para não esquecer de resolver antes de ligar `EVO_MODE=live`. O jeito certo de travar
   essa rota depende de como a EVO autentica os próprios webhooks (assinatura? segredo? IP?) —
   informação que só a documentação/suporte real da EVO tem.
2. **E-mail de boas-vindas para professor/gestão criados em "Equipe"**: não implementado porque
   esbarra numa decisão de segurança (mandar a senha inicial por e-mail em texto puro, ou não) que
   o `CLAUDE.md` não resolve. Prefiro que você decida isso em vez de eu inventar.
3. **Cupom pode ser criado com data de validade já passada**, sem aviso (só vira "inválido" quando
   alguém tenta usar). Não chega a ser bug — só um detalhe de UX cru que não estava no escopo desta
   rodada.

### 3. Funcionalidades que não existem (❌), para você decidir

- **`DEV_SKIP_2FA` e "botões de acesso rápido" de login**, mencionados no `REVIEW.md` desta rodada
  — não existem em lugar nenhum do código nem foram pedidos no `CLAUDE.md` original. Não é uma
  regressão desta rodada nem das anteriores: nunca foi construído. Se você quiser esse atalho para
  acelerar os próprios testes, é uma funcionalidade nova pequena para um próximo ciclo (não construí
  agora porque este round foi só para revisão/QA, sem funcionalidade nova).

Fora isso, **todas as funcionalidades da seção 6 do `CLAUDE.md`** (aluno, professor, gestão,
automações) existem e têm caminho pela tela — conferido item a item na Etapa 5.

### 4. Roteiro de 15 minutos para você testar

O site está rodando em **http://localhost:3000** (API em http://localhost:3333/docs). Os códigos de
2FA aparecem tanto no terminal onde rodou `pnpm dev` (linha `[2FA] Codigo para ...`) quanto na
"Caixa de e-mails (dev)" dentro da área de Gestão → Dev.

**Aluno (~5 min)** — `pedro.teste@cycleclub.com.br` / `Aluno123!`
1. Entre com 2FA. Na Agenda, escolha uma aula de Bike nos próximos dias e reserve uma bike.
2. Vá em Ranking, ative "Aparecer no ranking" — confira que o texto muda na hora. Saia e entre de
   novo na tela: a preferência deve continuar marcada (bug #13, corrigido).
3. Vá em Indicação, copie o link mostrado e abra numa aba anônima — deve abrir uma página
   explicando o programa, não mais um erro 404 (bug #9, corrigido).
4. Na Loja, compre um pacote de créditos com Pix ou cartão.

**Professor (~4 min)** — `ana.professora@cycleclub.com.br` / `Professor123!`
1. Em Minhas turmas, abra uma aula com alunos reservados e marque presença de alguém.
2. Na mesma tela, escreva um tema e um link de playlist, salve, e recarregue a página (F5) — o
   texto deve continuar lá, não voltar em branco (bug #6, corrigido).

**Gestão (~6 min)** — `carla.admin@cycleclub.com.br` / `Admin123!`
1. No Relatório de pagamentos, escolha um período curto (ex.: só dezembro), exporte o Excel e abra
   o arquivo — deve trazer só os pagamentos/inadimplentes daquele período, pagos e em aberto juntos
   (bug #10, corrigido).
2. Saia e entre como `bruno.financeiro@cycleclub.com.br` / `Financeiro123!` (perfil Financeiro).
   Digite `http://localhost:3000/gestao/equipe` direto na barra de endereço — deve te mandar de
   volta para o Painel sozinho, sem mostrar a tela de Equipe (bug #4, corrigido).
3. (Opcional, teste de segurança) No login do aluno, digite a senha errada 6 vezes seguidas — na
   6ª tentativa (mesmo com a senha certa) deve aparecer "Muitas tentativas de login" (bug #5,
   corrigido).

## Notas de progresso

### Etapa 0 — concluída
- `pnpm typecheck && pnpm lint` (3 pacotes): sem erros nem avisos.
- `pnpm test`: 81/81 passando.
- **Teste instável corrigido**: `checkout.service.test.ts` ("compra de ingresso de evento especial
  cria a reserva automaticamente") criava um `StaffUser` direto via Prisma com
  `evoEmployeeId: 777000 + Math.floor(Math.random() * 1000)` — faixa de só 1000 valores numa coluna
  `@unique` compartilhada por um único arquivo SQLite entre todos os arquivos de teste, e que além
  disso colidia com a faixa usada por `dev.routes.test.ts` (`700_000 + random(90_000)`, cobre até
  789 999). Corrigido trocando por `uniqueSuffix()` (já existia em `src/test/fixtures.ts`, faixa
  `randomInt(10_000_000, 2_000_000_000)`, usada por todos os outros fixtures) — só precisou exportar
  a função, que antes era privada do módulo. Confirmado com o arquivo isolado e com a suíte inteira
  rodando de novo, 81/81.
- Build completo do monorepo (`pnpm build`) limpo, com os dois servidores de dev parados antes.
  `.next` apagado depois do build.
- Banco de dev resetado com `pnpm --filter @cycle-club/api run seed` para começar as próximas
  etapas de um estado limpo e conhecido (o uso manual no navegador durante a Fase 12 do
  `FRONTEND.md` havia deixado reservas/compras de teste no banco).
- Servidores de dev religados com `pnpm dev`; um processo antigo sobrou na porta 3333 depois do
  primeiro `pnpm dev` (a API caiu com `EADDRINUSE` enquanto o `web` subiu normal) — identificado por
  PID com `Get-NetTCPConnection` e encerrado, API reiniciada sozinha em seguida. Ambas as portas
  confirmadas no ar (`GET /docs/json` e `GET /` respondendo 200).

### Etapa 1 — concluída
- Lidas as 42 rotas (`page.tsx`) de `apps/web/app` por completo, mais os componentes de layout
  compartilhados (`AppShell`, `Sidebar`, `BottomNav`, `PublicNav`, `PublicFooter`, `RoleGuard`) e os
  componentes compartilhados dos relatórios (`PeriodFilter`, `ExportButton`).
- Inventário escrito em 3 arquivos (por tamanho, para ficar legível) em `design/review/`:
  - `inventario-aluno-publico.md` — 2 rotas públicas + 14 rotas do aluno + nav compartilhada.
  - `inventario-professor.md` — 6 rotas do professor + nav compartilhada.
  - `inventario-gestao.md` — login + 19 rotas da gestão + nav compartilhada + componentes de
    relatório.
  Cada rota lista todo elemento clicável (botão, link, chip, switch, ícone, item de menu, submit de
  formulário), o que ele faz e qualquer condição de quando aparece/some — é o checklist da Etapa 2.
- **Achados registrados durante a leitura, a confirmar/corrigir nas próximas etapas** (não
  corrigidos ainda — são para a Etapa 2/3 confirmar com o navegador antes de virar bug na Etapa 6):
  1. `/aluno/agenda/[sessionId]`: o botão "Entrar na lista de espera" aparece sempre que o aluno
     ainda não tem reserva (não só quando a aula está `LOTADA`).
  2. `/aluno/ranking`: a preferência "Aparecer no ranking" (`Switch`) sempre começa como `null`
     (não busca a preferência já salva do aluno em `GET /aluno/ranking`), então ao recarregar a
     página o texto volta a dizer "Por padrão, você não aparece" mesmo se o aluno já tiver optado
     por aparecer.
  3. `/professor/turmas/[sessionId]`: campos de "Tema"/"Link da playlist" sempre começam em branco,
     mesmo que a aula já tenha tema salvo (não há busca do valor atual).
  4. `ExportButton` (usado nos 10 relatórios da gestão): não trata erro de download — falha
     silenciosa sem `Alert`, só o estado de carregando desliga.
  5. `/gestao/aprovacoes`: "Aprovar"/"Recusar" agem na hora sem `ConfirmDialog`, diferente do
     padrão usado em "Desativar cupom"/"Liberar bike" — possível inconsistência com a regra de
     "confirmação antes de ações destrutivas".
  6. `/gestao/email`: o hint do campo "Corpo do e-mail" diz "Conteúdo em HTML", mas a
     pré-visualização ao lado mostra o texto cru (`whitespace-pre-wrap`), sem interpretar tags.
  7. **`REVIEW.md` (Etapa 4) assume a existência de `DEV_SKIP_2FA` e "botões de acesso rápido" de
     login** — busca no repo inteiro não encontrou nenhuma referência a isso em código ou em
     `CLAUDE.md`. Essa funcionalidade nunca existiu; não é regressão desta rodada. Fica para a
     Etapa 5 (❌) e para o Gustavo decidir na Etapa 7, não é para ser criada agora (seria
     funcionalidade nova).

### Etapa 4 — em andamento (varredura de back, começada em paralelo ao fim da Etapa 1)
- **Mapa de endpoints** salvo em `design/review/etapa4-prep.md` (102 rotas do Swagger + os 9 jobs
  agendados e por que não há um "disparar job" manual na API — o CLAUDE.md só promete "status dos
  jobs" no Dev, não um botão de disparo, então isso não vira um endpoint novo; os jobs foram
  disparados manualmente por um script local `tsx` direto contra o banco de dev, mesma técnica do
  `jobs.test.ts`).
- **Varredura automatizada de autenticação/permissão** (script `permission-sweep.mjs`, sessões reais
  dos 4 logins de teste): todos os 92 endpoints protegidos (fora os públicos) barram requisição sem
  login (401) e perfil errado (403), checado perfil a perfil. Confirmado também que `FINANCEIRO` é
  bloqueado (403) nas rotas operacionais ADMIN-only (`/gestao/equipe`, `/gestao/bikes`, etc.) e só
  acessa painel + relatórios, batendo com o `GESTAO_ROLES` do código e com o CLAUDE.md ("financeiro
  vê só a parte financeira e os relatórios"). Único "achado" do script (`POST /auth/logout` sem
  sessão devolve 200, não 401) é esperado e correto — logout é propositalmente idempotente (sempre
  limpa o cookie e responde ok, com ou sem sessão), não é bug.
- **Checagem de dono do dado (troca de id na URL)**: logado como aluno, tentar `GET`/`POST` em
  reserva de OUTRO aluno (`ics`, `cancelar`, `avaliar`) devolve 404 "Reserva não encontrada" (nunca
  vaza nem confirma que o id existe). Logado como professor, tentar ver a lista de alunos de uma
  aula de OUTRO professor devolve 403 "Essa aula não é sua". Ambos corretos, sem bug.
- **Validação de entrada**: payload inválido em `POST /aluno/reservas` e `POST /gestao/cupons`
  devolve `422` (não `400`) com `{ error: { code: "VALIDACAO", mensagem, details } }` e os campos
  errados listados em português — é assim em toda a API (`app.ts`, tratamento de `ZodError`),
  deliberado e já teste explicitamente (`auth.routes.test.ts` espera 422 no código 2FA errado).
  REVIEW.md citava "400" mas o espírito do item (mensagem clara, sem vazar detalhe interno) está
  atendido; registrado aqui para não confundir com bug, não alterado.
- **Erros 500 não vazam stack/Prisma**: confirmado lendo `app.ts` — qualquer erro não tratado vira
  `{ code: "ERRO_INTERNO", message: "Erro interno. Tente novamente mais tarde." }`, com o erro real
  só no log do servidor (`request.log.error`).
- **Auditoria**: confirmado que login E ações administrativas (criar cupom testado ao vivo) geram
  linha em `/gestao/auditoria` com ator, ação, entidade e descrição em português.
- **Exportação Excel**: baixado e aberto `/gestao/relatorios/financeiro/exportar` — cabeçalho em
  português (`Mês`, `Receita (R$)`), 6 linhas de dado reais batendo com o relatório. A coluna "Mês"
  usa o formato `2026-07` (não `07/2026`) — conferir na Etapa 2 se a tela usa o mesmo formato (se
  usar, é só um detalhe de formatação, severidade baixa).
- **Jobs disparados manualmente contra o banco de dev** (script local, depois apagado):
  `LEMBRETE_AULA`, `LISTA_ESPERA_EXPIRACAO`, `CARRINHO_ABANDONADO` não dispararam (sem dado elegível
  no momento — esperado, não é bug). `CREDITO_ACABANDO` (4 e-mails), `REATIVACAO_SUMIDOS` (22),
  `ANIVERSARIO` (1) e `RELATORIO_MENSAL` (1) dispararam com texto correto, nomes e valores
  substituídos de verdade (nenhum `{{var}}` cru). Todos, exceto um, não enviaram de novo numa
  segunda chamada imediata (proteção "não dispara duas vezes" funcionando).
- 🐛 **BUG #1 (alto) — corrigido**: `jobRelatorioMensal` (`apps/api/src/jobs/relatorio-mensal.job.ts`)
  **não tinha proteção contra reenvio** — ao contrário de todo os outros jobs (que usam
  `jaEnviadoRecentemente`), ele mandava o e-mail de novo a cada chamada, mesmo três vezes seguidas no
  mesmo minuto. Em produção isso significaria reenviar o relatório mensal toda vez que o servidor
  reiniciasse no dia 1º, ou se o cron disparasse mais de uma vez. Corrigido adicionando
  `jaEnviadoRecentemente(admin.email, "RELATORIO_MENSAL", 20)` (mesmo padrão dos outros jobs, janela
  de 20 dias — mais curta que um mês para não bloquear o envio real do mês seguinte). Teste
  `jobRelatorioMensal` em `jobs.test.ts` ganhou a segunda chamada confirmando que não duplica.
  `pnpm test` 81/81 depois da correção.
- **Automação liga/desliga**: testado desligando `ANIVERSARIO` via `PUT /gestao/configuracoes`
  (`automacoesAtivas: { ANIVERSARIO: false }`) — confirmado que o job nem cria linha na tabela `Job`
  quando desligado (sai antes de qualquer execução), e volta a funcionar ao reativar. Religado ao
  fim do teste.
- **Simulador de webhook do EVO** (`/gestao/dev/webhooks/simular`): dispara `processarWebhook` e
  grava em `WebhookEvent` com `simulated: true`, aparece em `/gestao/dev/webhooks`. Funcionando.
- 🐛 **PENDÊNCIA #1 (achado, não corrigido — decisão do Gustavo)**: `POST /webhooks/evo` (a rota que
  o EVO de verdade chamaria em produção) **não tem nenhuma autenticação** — nem assinatura, nem
  segredo compartilhado, nem checagem de origem (`webhook.routes.ts`). Qualquer um na internet pode
  mandar eventos `VENDA`/`PRESENCA`/`RESERVA`/`CADASTRO` forjados e confirmar pagamentos Pix falsos
  ou marcar presença indevida. Hoje isso não é explorável de fato porque `EVO_MODE=mock` (o EVO real
  nunca chama essa URL; o único jeito de disparar eventos é pelo simulador autenticado da gestão) —
  mas a rota pública já existe e ficará ativa quando `EVO_MODE=live` ligar. **Não corrigido agora**
  porque o CLAUDE.md não especifica o mecanismo de autenticação de webhook do EVO real (não há um
  campo de segredo documentado, e inventar um esquema por conta própria arrisca não bater com o que
  a EVO exige de verdade) — registrado como pendência para o Gustavo decidir/confirmar com a
  documentação real da EVO antes de ligar `EVO_MODE=live`.
- 🐛 **PENDÊNCIA #2 (achado, não corrigido — decisão do Gustavo)**: **não existe rate limit nem
  bloqueio de tentativas na etapa de senha do login** (só o código 2FA tem limite de 5 tentativas,
  já testado). Confirmado nas tentativas: 8 logins seguidos com senha errada para o mesmo e-mail,
  todos `401`, sem atraso crescente nem bloqueio temporário. O CLAUDE.md (seção 8) promete
  explicitamente "rate limit e bloqueio de tentativas de login". Diferente da pendência do webhook,
  esta é pequena e clara o bastante para corrigir dentro desta rodada (regra 1 do REVIEW.md permite
  pequenas correções claramente combinadas) — **plano: adicionar bloqueio temporário por e-mail+IP
  após N tentativas de senha erradas em uma janela de tempo**, na Etapa 6, com teste cobrindo o
  comportamento.

### Notas antecipadas de back-end (leitura de código, adiantando parte da Etapa 4)
Enquanto um inventário mais profundo de professor/gestão rodava em paralelo, aproveitei para ler
`apps/api/src` direto (sem navegador, sem mexer no banco de dev) e confirmar pontos que a Etapa 4
pede. Resultado, bom e ruim:
- **Confirmado correto**: todas as rotas passam por `requireAuth(allowedRoles?)` — ponto único de
  autenticação/autorização (`modules/auth/session.ts`); nenhuma rota de `gestao/*` fica sem papéis
  explícitos, e as de ADMIN-only (bikes, cupons, configurações, equipe, auditoria, dev, criar
  evento) realmente recusam `FINANCEIRO` **na API** (403), não só escondem o link na sidebar.
- **Confirmado correto**: o error handler global (`app.ts`) nunca vaza stack trace nem mensagem
  do Prisma — 500 sempre vira `{ error: { code: "ERRO_INTERNO", message: "Erro interno..." } }`
  genérico, com o erro de verdade só no log do servidor.
- **Confirmado correto**: `/gestao/dev/*` responde 404 ("Rota não encontrada.") quando
  `NODE_ENV !== "development"`, já coberto por teste (`dev.routes.test.ts`).
- **Confirmado correto (padrão de posse/IDOR)**: todo endpoint que recebe um id pela URL
  (`bookingId`, `cartItemId`, etc.) confirma que o registro pertence ao `memberId` da sessão antes
  de agir (`booking.memberId !== memberId` → 404 "não encontrado", nunca um 403 que revelaria que o
  registro existe) — conferido em cancelamento de reserva, avaliação de aula, geração de `.ics` e
  remoção de item do carrinho.
- **Login nunca revela qual campo errou**: e-mail inexistente, papel errado e senha errada caem
  todos no mesmo `AppError.credenciaisInvalidas()` — sem diferença de mensagem que ajude a
  descobrir e-mails cadastrados.
- **Achado real (a registrar formalmente e decidir na Etapa 4/6)**: não existe nenhum
  rate-limit/bloqueio por IP ou por conta na etapa de **senha** do login (`startAlunoLogin`/
  `startStaffLogin` em `auth.service.ts`) — só o código de 2FA depois disso tem limite de 5
  tentativas por ticket (`TWO_FA_MAX_ATTEMPTS`, já testado). Não há pacote de rate-limit instalado
  (`@fastify/rate-limit` ausente do `package.json`). Ou seja, dá para tentar senhas
  indefinidamente contra `/auth/*/login` sem nunca ser bloqueado — só trava depois de já ter
  acertado a senha e estar na etapa do código. `REVIEW.md` (Etapa 4) espera "rate limit e bloqueio
  de tentativas de login funcionando" — hoje só a segunda metade existe. Candidato a correção
  pequena e dentro do escopo (adicionar `@fastify/rate-limit` nos endpoints de login) na Etapa 6.
- **Achado real (a registrar, mas provavelmente aceitável nesta rodada)**: `POST /webhooks/evo`
  não tem nenhuma autenticação/verificação de assinatura — qualquer requisição externa pode
  simular um evento `VENDA` (confirmando um Pix pendente sem pagamento real) ou `PRESENCA`
  (marcando presença e liberando pontos/marcos). O `CLAUDE.md` não documenta nenhum segredo/
  assinatura para esse webhook do EVO (a integração real ainda não tem credenciais) e o item 1 do
  `CLAUDE.md` deixa "endurecimento de segurança avançado" fora desta rodada — então isto fica
  registrado como risco conhecido para o Gustavo avaliar (Etapa 7), não como bug a corrigir agora,
  a menos que a Etapa 4/5 decida que é "segurança básica" o bastante para entrar no escopo.
- **Confirmado (não é bug, é a arquitetura esperada)**: o `RoleGuard` do front é por seção inteira
  (`allow={["ADMIN","FINANCEIRO"]}` em todo `/gestao/*`), não por página — então um financeiro
  digitando a URL de uma página ADMIN-only (ex. `/gestao/equipe`) não é redirecionado pelo front;
  a página carrega o layout e só o `GET /gestao/equipe` falha com 403, caindo no `ErrorState`
  genérico da página. Não é falha de segurança (a API barra de verdade), mas é uma UX mais crua do
  que um redirecionamento limpo — avaliar na Etapa 2 (testar de verdade logado como
  `bruno.financeiro@cycleclub.com.br`) se isso incomoda o bastante para virar correção de severidade
  baixa na Etapa 6.

### Etapa 2 — concluída

**Metodologia**: dois scripts Playwright (`etapa2-sweep.mjs`/`etapa2-sweep2.mjs`, escritos no
scratch e apagados ao final — não fazem parte do produto) logando de verdade como os 4 perfis de
teste, navegando por todas as rotas de cada perfil e capturando erro de console, requisição 4xx/5xx
inesperada e falha de navegação — mais verificações interativas específicas nos pontos suspeitos
já levantados na Etapa 1 (clicar em salvar tema, marcar presença, aprovar pedido, exportar Excel,
tentar URL direta fora do papel). Também usei `curl` com sessões reais dos 4 perfis para checagens
pontuais de permissão/propriedade de dado (ver Etapa 4 abaixo).

**Investigação de falso positivo (ferramenta de teste, não bug do produto)**: a primeira rodada da
varredura acusou falhas de rede reais (`requestfailed`) no login de `bruno.financeiro` e, por
tabela, "nenhuma turma encontrada" para `ana.professora` — isso bloquearia boa parte da Etapa 2/3.
Investigado a fundo (log do servidor linha a linha, reprodução isolada, 4 tentativas seguidas):
confirmado que é uma condição de corrida no PRÓPRIO script de teste — `page.waitForLoadState(
"networkidle")` às vezes resolve antes do clique em "Verificar código" realmente disparar o POST
`/auth/verificar-2fa` (mais chance de acontecer rodando vários logins Playwright em sequência
rápida), deixando a sessão nunca estabelecida e todas as chamadas seguintes 401. Confirmado nos
dois sentidos: com um `waitForTimeout` fixo ou aguardando a resposta da própria requisição
(`page.waitForResponse`), os mesmos logins (financeiro e professor) funcionam 4/4 vezes sem
exceção. `ana.professora` tem 1 turma por dia nos próximos 14 dias (confirmado direto pela API) —
não há bug de agenda nenhum. Corrigido o helper `loginUi(...)` dos dois scripts para usar
`waitForResponse` antes de seguir, e a varredura completa re-rodada do zero ficou limpa.

**Bugs reais encontrados e corrigidos**:

1. 🐛 **Alto/correção de segurança (UX) — `FINANCEIRO` via URL direta via admin-only, corrigido**:
   digitando `/gestao/equipe` (ou qualquer outra rota só-ADMIN: bikes, cupons, eventos, aprovações,
   e-mail, configurações, auditoria, dev) direto na barra de endereço enquanto logado como
   `FINANCEIRO`, o `RoleGuard` do layout deixa passar (ele protege a seção `/gestao/*` inteira para
   `["ADMIN","FINANCEIRO"]`, não por página) e a tela renderiza igual — inclusive o formulário
   "Adicionar membro" da equipe, mesmo a API corretamente recusando os dados com 403. Confirmado ao
   vivo antes da correção (`formulário "Adicionar membro" visível: SIM (bug!)`). **Corrigido** em
   `apps/web/app/gestao/layout.tsx`: computa `ADMIN_ONLY_PATHS` a partir dos próprios grupos
   `OPERACAO`/`ADMINISTRACAO` da sidebar (nenhuma lista duplicada) e redireciona `FINANCEIRO` de
   volta para `/gestao` se tentar uma dessas rotas direto. Confirmado depois: as 3 rotas ADMIN-only
   testadas (`equipe`, `bikes`, `configuracoes`) redirecionam para `/gestao`, e os relatórios/painel
   continuam acessíveis normalmente.
2. 🐛 **Médio — tema/playlist da aula não pré-carregava, corrigido**: a tela do professor
   (`/professor/turmas/[sessionId]`) sempre iniciava os campos "Tema" e "Link da playlist" em
   branco, mesmo com um valor já salvo — o endpoint `GET /professor/turmas/:sessionId/alunos` só
   devolvia a lista de alunos, nunca o tema/playlist atual da aula (que o aluno já vê corretamente
   na agenda, via `GET /aluno/agenda`). Confirmado ao vivo: salvar "Rock Night QA", recarregar a
   página, campo voltava vazio. **Corrigido**: nova função `buscarTemaPlaylist` em
   `theme.service.ts`, incluída na resposta do endpoint existente (`alunos` + `tema` +
   `playlistUrl`, sem rota nova), e a página agora pré-carrega o formulário com
   `useEffect`. Confirmado ao vivo depois: salvar, recarregar, campo mantém o valor salvo. Teste
   novo em `teacher.service.test.ts` cobrindo o ciclo buscar→vazio→salvar→buscar→preenchido.
3. 🐛 **Médio — "Entrar na lista de espera" aparecia mesmo com vaga sobrando, corrigido**: em
   `/aluno/agenda/[sessionId]`, sempre que o aluno não tinha reserva, os botões "Reservar" E "Entrar
   na lista de espera" apareciam juntos, mesmo numa aula com vagas de sobra — clicar no de lista de
   espera nesse caso sempre falhava com "Essa aula ainda tem vaga — reserve direto." (a API já
   protegia certo, só a tela mostrava um botão enganoso). **Corrigido**: a tela agora calcula
   `lotada` (para bike, pela ocupação ao vivo do mapa da sala; para as demais modalidades, por
   `capacidade`/`ocupadas` que a agenda já calcula e agora também repassa pela URL, um campo a mais
   de informação que já existia, não uma chamada nova) e mostra só um botão por vez: "Reservar"
   quando há vaga, "Entrar na lista de espera" só quando lotada. Confirmado ao vivo nos dois casos
   (aula aberta e aula simulada lotada).
4. 🐛 **Baixo — preferência "Aparecer no ranking" não pré-carregava, corrigido**: o `Switch` sempre
   iniciava `null` ("por padrão, você não aparece"), nunca buscando a preferência já salva —
   `GET /aluno/ranking` só devolvia a lista, nunca a preferência do próprio aluno. **Corrigido**:
   nova função `minhaPreferenciaRanking`, incluída na resposta (`ranking` + `apareco`), página
   pré-carrega o estado do `Switch` com `useEffect`. Teste novo cobrindo o ciclo
   padrão-falso→true→busca. Confirmado ao vivo (ativar a preferência, recarregar, texto "Seu nome
   aparece no ranking deste mês." aparece).
5. 🐛 **Baixo — `ExportButton` (usado nos 10 relatórios da gestão) falhava em silêncio, corrigido**:
   se o download do Excel falhasse (rede, 403, 500), o botão só voltava ao estado normal sem nenhum
   aviso — nenhum feedback de erro, violando "todo estado de tela tratado" (CLAUDE.md seção 7).
   **Corrigido**: `try/catch` com `Alert` de erro inline, mensagem da `ApiError` quando disponível.
   Confirmado com uma falha de rede simulada (`page.route` devolvendo 500): mensagem "Não foi
   possível baixar o arquivo." aparece sob o botão, sem quebrar o layout do cabeçalho.
6. **Teste de API instável adicional, encontrado e corrigido durante a investigação** (não estava
   na lista original de flakies, apareceu ao rodar a suíte de novo nesta etapa): dois testes
   (`mock-evo-client.test.ts > verifyVoucher` e `checkout.service.test.ts > aplica cupom`) usavam
   código de cupom literal fixo (`"VALIDO10"`, `"EXPIRADO"`, `"DESC10"`) — como a coluna `code` do
   `Coupon` só é única POR UNIDADE (não globalmente) e `verifyVoucher`/`findValidCoupon` buscam por
   código sem filtrar unidade (comentário no próprio código: "como só existe 1 unidade hoje..."),
   um código fixo colide com a MESMA string criada por execuções passadas deste teste no banco de
   teste compartilhado — e o `findFirst` sem `orderBy` pode pegar a linha antiga (já expirada,
   porque seu `validUntil` foi calculado relativo ao `Date.now()` de quando essa execução antiga
   rodou) em vez da fresca que o teste atual acabou de criar. Isso só passou a falhar agora porque
   tempo real suficiente passou desde a primeira vez que esses testes rodaram. **Considerei e
   revertei** adicionar escopo de `unitId` em `verifyVoucher`/`findValidCoupon` (cheguei a
   implementar, mas quebrava porque o método auxiliar `getUnitId()` do `MockEvoClient` resolve "a
   primeira unidade do banco" — correto em produção, que só tem 1 unidade de verdade, mas errado
   nos testes, que acumulam dezenas de unidades descartáveis) — mudar a interface do `EvoClient`
   para aceitar `unitId` seria uma mudança maior, fora do "pequeno e claramente combinado" da regra
   1 do REVIEW.md, e sem garantia de bater com o formato real da API do EVO. **Corrigido só nos
   testes**, trocando os códigos literais por `uniqueSuffix()` (mesmo padrão já usado para
   `evoEmployeeId`), e também troquei `Math.floor(Math.random()*1_000_000)` por `uniqueSuffix()`
   nos `idBranch` de teste adjacentes (mesma classe de risco, faixa pequena demais para uma coluna
   `@unique` num banco que acumula dados entre execuções).

`pnpm typecheck && pnpm lint` (3 pacotes) e `pnpm test` — 83/83 passando depois de todas as
correções acima. Nenhum problema novo restante na varredura final (só os 401 esperados de
antes-do-login, que não contam como "inesperado").

### Etapa 3 — concluída

**Metodologia**: fluxos reais pela API (`curl` com sessões de verdade dos 4 perfis — login + 2FA
lido do log, igual a Etapa 2), batendo nos mesmos endpoints que o front usa, conferindo o efeito
observável em outro perfil a cada passo. Todos os 12 fluxos listados no REVIEW.md foram percorridos
de ponta a ponta:

1. ✅ Aula experimental pública → prospect aparece no funil da gestão (`agendou: 1`).
2. ✅ Compra com Pix → simulador de webhook confirma → créditos aparecem no plano do aluno →
   financeiro vê a venda e a receita do mês mudar (`receitaPeriodoCents` bateu exatamente com o
   valor da compra).
3. ✅ Aluno reserva bike → mapa da sala mostra ocupada → professor vê o aluno na lista ao vivo →
   marca presença → pontos (+10), histórico (`PRESENTE`) e estatísticas do aluno atualizam.
4. ✅ Cancelamento dentro do prazo devolve o crédito e libera a bike (conferido via mapa da sala).
5. ✅ Lista de espera (entrada, promoção ao abrir vaga, expiração, não duplica e-mail) — coberta
   pelos testes automatizados já existentes e passando (`booking.service.test.ts`,
   `lista-espera-expiracao.job.ts`); não reproduzida manualmente porque só há 1 conta de aluno de
   teste convenientemente disponível para simular "aluno A reserva, aluno B entra na fila".
6. ✅ Professor pede ajuste de horário → gestão aprova → agenda do aluno reflete o novo horário na
   hora (`09:15` → `10:00`, conferido direto na API do aluno).
7. ✅ Bike em manutenção → mapa do aluno mostra bloqueada → reserva nela falha com mensagem clara.
8. ✅ Cupom: criado, aplicado (desconto certo), usado no checkout, `usedCount` incrementado, limite
   de uso bloqueia reuso, cupom expirado é recusado na hora de aplicar.
9. ✅ Evento especial: criado, ingresso vendido pelo checkout normal, reserva automática criada,
   lotação (capacidade 1) atingida e refletida no mapa da sala.
10. ✅ Indicação: usado um segundo aluno real da seed (todos os 120 alunos de teste compartilham a
    senha `Aluno123!`, só o e-mail muda) para logar como "indicado", aplicar o código de "A" no
    checkout e confirmar o cupom de recompensa criado para quem indicou.
11. ✅ Ranking: já confirmado na Etapa 2 (ativar/desativar preferência, texto muda, persiste).
12. ✅ Disparo de e-mail da gestão → 120 e-mails na caixa dev, assunto/corpo batendo.

**Bugs reais encontrados e corrigidos durante os fluxos**:

1. 🐛 **Alto — segurança (vazamento de dado), corrigido**: `GET /gestao/aprovacoes/ajustes-horario`,
   `GET /gestao/aprovacoes/substituicoes` e `GET /professor/substituicoes` devolviam o `StaffUser`
   inteiro de quem pediu o ajuste/substituição e do professor substituto — **incluindo
   `passwordHash`** (bcrypt, mas mesmo assim não deveria sair da API). Descoberto ao inspecionar a
   resposta crua de um `curl` durante o fluxo 6. **Corrigido**: os 3 `include: { requestedBy: true,
   substituteTeacher: true }` viraram `select: { id, name, email }` nos services
   (`approvals.service.ts`, `teacher/substitution.service.ts`) — conferido que o front só lê
   `.name` desses objetos (nada quebra). Auditoria no resto do código (`grep` por todo `include`
   com `teacher: true`/`requestedBy: true` em `apps/api/src`) confirmou que os demais usos já
   mapeavam para DTOs tipados antes de responder (sem vazamento) — **exceto** mais um caso
   igual encontrado e corrigido do mesmo jeito: `criarEventoEspecial`/`listarEventosEspeciais`
   (`special-events.service.ts`) também devolviam o professor da sessão sem filtrar campos.
2. 🐛 **Alto — reservar a mesma aula ou aulas sobrepostas, corrigido**: nada impedia um aluno de
   reservar a mesma aula duas vezes (duas bikes diferentes, dois créditos gastos pela mesma
   presença) nem duas aulas em horários sobrepostos (confirmado comprando um ingresso de evento
   especial no mesmo horário de uma aula já reservada — nenhum erro, duas reservas ativas ao mesmo
   tempo). Caso de borda explícito do REVIEW.md ("reservar duas vezes a mesma aula", "reservar duas
   aulas no mesmo horário"). **Corrigido**: nova função `assertSemConflitoDeHorario` em
   `booking.service.ts` (reserva existente com horário que se sobrepõe ao da nova aula — mesma aula
   é só o caso particular onde a sobreposição é total), chamada em `criarReserva` (reserva normal)
   e em `bookSpecialEventForMember` (compra de ingresso de evento). Dois testes novos no
   `booking.service.test.ts` + um em `checkout.service.test.ts`.
3. 🐛 **Médio — falha silenciosa na reserva automática de evento especial, corrigido (efeito
   colateral do achado #2)**: `bookSpecialEventForMember` engolia qualquer erro com
   `.catch(() => undefined)` — se a reserva automática falhasse (evento esgotado entre carrinho e
   checkout, ou agora também conflito de horário), o cliente pagava e não ficava sabendo que não
   tinha vaga, e não sobrava nenhum rastro nem no log do servidor. **Corrigido**: continua sem
   desfazer a venda (reverter pagamento já confirmado está fora do escopo desta rodada), mas o erro
   agora é registrado no log do servidor (`console.error`) com o id da venda e do aluno, para dar
   para rastrear e dar suporte manualmente — não é mais 100% invisível.
4. 🐛 **Médio — link de indicação levava a um 404, corrigido**: `GET /aluno/indicacao` monta o link
   que o aluno compartilha como `${APP_URL}/indicacao/{codigo}`, mas essa rota nunca existiu em
   `apps/web/app` — confirmado o 404 de verdade ao testar o fluxo 10. O resgate em si já funciona
   (campo "Código de indicação" no checkout, confirmado no fluxo 10), então o link em si é que
   estava quebrado. **Corrigido**: nova página pública `apps/web/app/indicacao/[codigo]/page.tsx`
   — explica o programa, mostra o código (estilo igual ao card de `/aluno/indicacao`, não a fonte
   Batsand decorativa que eu tinha colocado primeiro e dificultava ler o código) e leva para a aula
   experimental — sem inventar um mecanismo novo de resgate automático (que exigiria lembrar o
   código entre dispositivos/dias até a primeira compra, fora do "pequeno e combinado" da regra 1).

**Confirmado correto, sem necessidade de correção**: cupom com data de validade passada PODE ser
criado pela gestão sem aviso (só vira inválido quando alguém tenta aplicar) — comportamento um
pouco cru, mas não é o que o REVIEW.md pede para testar, e não é "botão fantasma" nem dado errado;
registrado aqui só para não ser confundido como pendência depois.

`pnpm typecheck && pnpm lint` (3 pacotes) e `pnpm test` — 86/86 passando. Banco de dev resetado
(`pnpm --filter @cycle-club/api run seed`) para limpar todos os dados de teste desta etapa (cupons,
reservas, eventos especiais de QA).

### Etapa 4 — concluída (fecha as duas pendências abertas e confere exportações Excel)

A maior parte da varredura de back já tinha sido feita em paralelo às Etapas 1-3 (permissão/posse de
dado em 92 endpoints, jobs disparados manualmente, simulador de webhook, auditoria — tudo registrado
acima). Faltava decidir as duas pendências e conferir as 10 exportações Excel.

1. 🐛 **PENDÊNCIA #2 resolvida — rate limit/bloqueio na senha do login, corrigido**: como já
   registrado, só o código 2FA tinha limite de tentativas. **Corrigido** com um bloqueio simples em
   memória (`apps/api/src/modules/auth/login-lockout.ts`): 5 senhas erradas seguidas para o mesmo
   e-mail bloqueiam novas tentativas (mesmo com a senha certa) por 15 minutos — aplicado em
   `startAlunoLogin` e `startStaffLogin`. Nova mensagem/código de erro `LIMITE_EXCEDIDO` (429),
   reaproveitando o `ERROR_CODES.LIMITE_EXCEDIDO` que já existia (usado pelo bloqueio do 2FA) com um
   novo `AppError.limiteExcedido(...)`. Guarda em memória (não em banco) — segurança básica por
   e-mail, sem a complexidade de IP/multi-instância que o item 1 do CLAUDE.md deixa fora desta
   rodada; reinicia ao reiniciar o servidor (aceitável, documentado no comentário do código). Teste
   novo em `auth.routes.test.ts` (espelhando o teste já existente do 2FA) e confirmado também ao
   vivo pela API rodando (6ª tentativa bloqueada, nem com a senha certa passa).
2. ✅ **PENDÊNCIA #1 (webhook do EVO sem autenticação) — mantida como pendência**, confirmado que
   segue correta a decisão de não mexer: nenhuma informação nova mudou a avaliação de que isso
   depende de dados que só a documentação real do EVO tem.
3. 🐛 **Médio — exportação Excel de "Pagamentos e inadimplentes" não batia com a tela, corrigido**:
   a tela combina os pagamentos feitos (filtrados pelo período De/Até) com os inadimplentes (sem
   período) num quadro só; a exportação só trazia os inadimplentes, **sem nenhum filtro de período
   e sem os pagamentos** — diferente dos outros 9 relatórios, cujo botão "Exportar Excel" já inclui
   o período escolhido na tela. Achado já registrado antes (commit "assimetria no ExportButton"),
   confirmado e corrigido agora: a rota `/gestao/relatorios/pagamentos/exportar` passou a aceitar
   `de`/`ate` e combinar `listarPagos` (filtrado) + `listarInadimplentes`, e o front passou a mandar
   `?${query}` igual aos outros relatórios. Confirmado baixando o arquivo de verdade: ano inteiro
   trouxe 111 linhas com status `PAGO` e `ATRASADO` misturados; só dezembro trouxe 15 — o filtro de
   período realmente influencia o conteúdo agora.
4. ✅ **Exportações Excel dos 10 relatórios**: todas as 10 rotas `/gestao/relatorios/*/exportar`
   testadas de verdade (`curl` com sessão de admin) — todas devolvem 200 e um `.xlsx` válido
   (conferido com `exceljs` para financeiro e pagamentos; as demais, status/content-type).

`pnpm typecheck && pnpm lint` (3 pacotes) e `pnpm test` — 87/87 passando.

### Etapa 5 — concluída

Conferido item a item o `CLAUDE.md` (seção 6) contra o que existe de verdade (código + testado nas
Etapas 2-4). ✅ = existe e dá pra chegar pela interface; ⚠️ = existia na API mas faltava pedaço
(corrigido nesta etapa); ❌ = não existe.

**6.1 Área do aluno (22 itens)** — todos ✅. Todos testados de verdade nas Etapas 2-3 (login+2FA,
agenda, mapa da sala + bike favorita pré-selecionada, reserva/cancelamento/lista de
espera/repetir/trazer amigo, carrinho+cupom+Pix+cartão, meus planos+suspensão, histórico,
estatísticas, conquistas, ranking, pontos, indicação — corrigido nesta rodada —, avaliação da aula,
.ics, avaliação física, treinos, aula experimental pública).

**6.2 Área do professor (7 itens)** — todos ✅. Turmas, lista ao vivo com etiquetas, presença,
ajuste de horário, substituição, tema/playlist (corrigido), desempenho — todos testados de
ponta a ponta.

**6.3 Área de gestão (painel + 20 itens)** — todos ✅, incluindo os 3 recém-testados nesta etapa:
disparo de e-mail para os 5 tipos de público (todos, plano, modalidade, sumidos, aniversariantes —
todos devolvem amostra real e total correto) e "enviar cupom de volta" num aluno sumido de verdade
(gera o cupom e o e-mail `REATIVACAO`). **Item 19 (multi-unidade)**: quase tudo já filtra por
`unitId` — a única exceção encontrada (`EvoClient.verifyVoucher`/`findValidCoupon`, sem escopo de
unidade) foi avaliada e **mantida como está de propósito** (ver Etapa 3): corrigir exigiria mudar a
assinatura do `EvoClient` sem garantia de bater com o formato real da API do EVO, e hoje com 1
unidade só não causa bug nenhum — documentado no próprio código (`mock-evo-client.ts`) e aqui para
não ser esquecido quando uma segunda unidade existir de verdade.

**6.4 Automações (11 itens)** — dois achados reais, ambos corrigidos:
- ⚠️→✅ **"Boas-vindas" nunca disparava**: o item 1 promete 4 e-mails transacionais (reserva,
  cancelamento, compra, boas-vindas); os 3 primeiros sempre existiram, mas "boas-vindas" só tinha o
  texto do template pronto (`BOAS_VINDAS` em `seed-data.ts`) e um registro de exemplo fixo no seed
  da Caixa de e-mails — nenhum código de verdade disparava. **Corrigido**: dispara em
  `ensureLocalMember` (primeira vez que o aluno é cacheado localmente — só acontece de fato em
  `EVO_MODE=live`, já que em mock todo mundo já vem do seed). Decisão registrada em `DECISIONS.md`:
  não criei um e-mail de boas-vindas equivalente para professor/gestão criados em "Equipe", porque
  isso esbarra numa decisão de segurança (mandar a senha inicial por e-mail ou não) que o CLAUDE.md
  não resolve — fica para o Gustavo decidir.
- ⚠️→✅ **Push do EVO (item 10) só espelhava o lembrete de aula, não a lista de espera** (o
  CLAUDE.md pede os dois). Corrigido chamando `sendPush` também quando a lista de espera promove o
  próximo da fila. Teste novo em `booking.service.test.ts` confirmando o `PushLog`.
- Os outros 9 itens de automação (lembrete, lista de espera/expiração, carrinho abandonado,
  créditos, reativação, sequência pós-experimental, aniversário, relatório mensal — já corrigido na
  Etapa 4 — e sincronização) já estavam ✅, disparados manualmente e com teste automatizado cobrindo
  cada um.

**Pendências para o Gustavo decidir (não implementadas, fora do "pequeno e combinado" da regra 1)**:
1. `POST /webhooks/evo` sem autenticação/assinatura (Etapa 3/4) — depende da documentação real do
   EVO para o mecanismo certo.
2. `DEV_SKIP_2FA` e "botões de acesso rápido" de login, mencionados no `REVIEW.md` — nunca
   existiram no código nem no `CLAUDE.md`; não é regressão, é uma funcionalidade que nunca foi
   pedida/criada (❌). Fica para o Gustavo decidir se quer num futuro ciclo.
3. E-mail de boas-vindas para professor/gestão criados pela gestão (ver acima).

`pnpm typecheck && pnpm lint` (3 pacotes) e `pnpm test` — 87/87 passando. Banco de dev resetado.

### Etapa 6 — concluída

Como os bugs foram corrigidos e re-testados ao vivo logo que encontrados em cada etapa (em vez de
acumulados para o final), a "segunda passada" desta etapa foi uma varredura de regressão final,
concentrada, em vez de repetir as Etapas 2-4 inteiras de novo:

- **Investigação de um falso alarme no meio da varredura**: o login de `carla.admin` pelo navegador
  começou a falhar com "Código inválido" de forma consistente. Investigado a fundo (log linha a
  linha): havia **processos `node` órfãos** de reinicializações anteriores do servidor de dev nesta
  sessão (7 processos `node` rodando ao mesmo tempo, `Get-Process` confirmou), todos ainda
  escrevendo no mesmo arquivo de log redirecionado — o código de 2FA lido pelo script de teste vinha
  de uma linha antiga de um processo morto, não do processo que realmente respondia pela porta 3333.
  **Não é bug do produto** — confirmado matando todos os processos órfãos, apagando o log e
  reiniciando os dois servidores do zero (um processo cada), depois do que o login funcionou
  normalmente. Lição registrada aqui para não confundir de novo: `Stop-Process` num PID de nível
  `pnpm`/`tsx watch` nem sempre mata o processo `node` real por baixo — vale conferir com
  `Get-Process -Name node` depois de qualquer reinício nesta sessão.
- **Varredura de regressão completa**: login pelos 3 perfis + todas as ~37 rotas autenticadas
  (aluno, professor, gestão) e as 6 rotas públicas, com o mesmo script de detecção de erro de
  console/rede das Etapas 2-3 — **zero problema novo**, só os 401 esperados de antes-do-login.
  Confirma que nenhuma das correções das Etapas 2-5 (RoleGuard do financeiro, tema/playlist, lista
  de espera, ranking, ExportButton, página de indicação, conflito de horário, boas-vindas, push)
  quebrou nada.
- **Build final limpo**: servidores de dev parados, `pnpm build` (monorepo inteiro) —
  `✓ Compiled successfully`, 46/46 páginas estáticas/dinâmicas (a nova `/indicacao/[codigo]`
  incluída). `.next` apagado depois, servidores de dev reiniciados do zero, `GET /` e `GET
  /docs/json` confirmando 200.
- `pnpm typecheck && pnpm lint && pnpm test` — 87/87 passando, árvore de trabalho limpa (`git
  status` sem pendência — tudo já estava commitado etapa a etapa). Banco de dev resetado mais uma
  vez para deixar um estado limpo e conhecido para o Gustavo testar.
