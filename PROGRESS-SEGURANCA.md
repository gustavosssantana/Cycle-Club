# PROGRESS-SEGURANCA.md — Revisão de segurança e bugs (SEGURANCA.md)

> Rodado depois do `OPCAO-B.md` (concluído, ver `PROGRESS-EVO.md`). Objetivo: deixar o sistema
> seguro e sem falhas antes de ir pro ar. Pensando como um atacante e como o QA mais exigente.

## RELATÓRIO FINAL

### Em uma frase

O sistema tinha algumas falhas sérias (a mais grave deixava qualquer um na internet "pagar" uma
compra sem pagar nada) — todas corrigidas e testadas; o que ficou pendente são migrações grandes de
dependências e a revisão jurídica da política de privacidade, nenhuma delas bloqueando o uso do
sistema hoje.

### O que foi achado e corrigido, por severidade

**Crítico**
- O webhook do EVO (`POST /webhooks/evo`) não pedia nenhuma senha/segredo — qualquer pessoa na
  internet que soubesse a URL podia mandar "essa venda Pix foi paga" pra uma compra pendente e ganhar
  crédito sem pagar nada. Agora exige um segredo (`EVO_WEBHOOK_SECRET`) que só nós e o EVO vamos saber.
- O Next.js (a parte do site que o aluno/gestão vê) estava numa versão com uma falha crítica conhecida
  publicamente (bypass de autorização). Atualizado para a versão mais nova da mesma linha (14.2.35).

**Alto**
- Duas "corridas" de concorrência: reservar com o último crédito disponível, e usar um cupom de uso
  único — nos dois casos, duas pessoas agindo ao mesmo tempo (ex.: duas abas abertas) podiam "ganhar"
  as duas, gastando mais crédito ou cupom do que existia. Corrigido com travas no banco de dados.
- A tela de "Equipe" da gestão e o relatório de "Pagamentos" vazavam a senha (com hash, não em texto
  puro, mas ainda uma falha) de professores/gestão e de alunos nas respostas da própria API.
- Um nome de aluno ou de convidado com um código malicioso (ex.: `<img ... onerror=...>`) executava
  na tela de "Caixa de e-mails" da gestão. Corrigido escapando esses valores.
- Faltava qualquer aviso sobre privacidade no cadastro, e qualquer jeito do aluno baixar os próprios
  dados ou pedir pra excluir a conta — exigência da LGPD. Os dois agora existem.
- Não existia backup do banco nem instrução de como restaurar — risco real, já que o servidor é da
  cliente.

**Médio**
- Gestão de uma unidade conseguia agir sobre pedidos/alunos de **outra** unidade (trocando o id na
  URL) em 4 pontos diferentes — hoje só existe 1 unidade em produção, mas o sistema é multi-unidade
  por desenho, então é uma falha real pro futuro, já corrigida.
- Trocar a senha ("esqueci a senha") não encerrava as sessões/aparelhos lembrados antigos.
- Não havia limite de tentativas por IP em login, 2FA, cadastro, "esqueci a senha", cupom, checkout
  nem na reserva de aula experimental (pública, sem login) — só existia trava por conta.
- Nenhuma resposta da API tinha cabeçalho de segurança (`X-Frame-Options`, CSP, etc.).
- Exportação de relatório em Excel não deixava rastro de quem exportou o quê.

**Baixo**
- Custo do bcrypt (hash de senha) estava no mínimo recomendado — subido de 10 para 12.
- Um cupom percentual cadastrado por engano acima de 100% podia deixar o total do carrinho negativo.

### O que ficou pendente, e por quê

- **Migrações grandes de dependência** (Fastify 4→5, Zod 3→4, Vitest 2→3/4, Faker 9→10): o `pnpm audit`
  aponta falhas que só têm correção nessas versões maiores, mas migrar qualquer uma delas exige reler
  documentação de breaking changes e re-testar tudo — risco de quebrar o sistema maior do que cabia
  numa rodada de "corrigir sem quebrar". Nos 3 primeiros casos o risco real de hoje é baixo (dependência
  de desenvolvimento, nunca exposta a usuário, ou caminho de código nunca executado pelo nosso uso) —
  ver detalhes item A13 na tabela. Recomendo reservar um tempo dedicado pra essas migrações, com uma
  rodada de testes manual completa depois.
- **Teste visual real em navegador/tablet**: a ferramenta de automação de navegador não estava
  disponível neste ambiente, então as 3 telas novas/alteradas (cadastro, segurança do aluno, aprovações
  da gestão) foram confirmadas funcionando via chamadas diretas à API e ao servidor (nenhum erro,
  conteúdo esperado no HTML), mas não clicadas manualmente, e os tamanhos de tablet (820×1180 e
  1180×820) não foram testados. Recomendo uma passada rápida (10-15 min) num navegador de verdade ou no
  próprio tablet antes de apresentar pra cliente.
- **Mascaramento de CPF**: não havia o que mascarar — nenhuma tela de gestão ou relatório mostra o CPF
  do aluno hoje. Se um dia existir uma tela assim, aplicar máscara lá.
- **Upload de arquivo**: não existe nenhuma funcionalidade de upload hoje (a biblioteca está instalada
  mas nunca usada) — nada a proteger ainda.

### O que depende da cliente ou de advogado

- **Política de privacidade**: o texto em `packages/shared/src/legal.ts` é um **rascunho**, escrito pra
  deixar o cadastro funcional com um aviso honesto — precisa ser revisado por um advogado antes de valer
  como política de privacidade de verdade (prazo de retenção de dados financeiros, direitos do titular
  conforme a LGPD, etc.).
- **Pedido de exclusão de conta**: o sistema cria o pedido e deixa pendente pra gestão decidir, mas a
  exclusão de fato (o que apagar, o que manter por quanto tempo por obrigação fiscal/financeira) é uma
  decisão manual da gestão — pode valer orientação de um advogado ou contador sobre prazo de retenção.
- **Migração pra PostgreSQL/produção de verdade**: esta revisão não testou infraestrutura de produção
  (HTTPS, domínio real, PostgreSQL) — isso é um passo separado, fora do que esta rodada cobre.

### Roteiro de 10 minutos pra você (Gustavo) testar a segurança básica sozinho

1. **Login errado 6x**: tente entrar com a senha errada 6 vezes na mesma conta de aluno — a 6ª tem que
   ser bloqueada (mensagem de limite excedido), não só "senha errada".
2. **Sem passwordHash**: abra `/gestao/equipe` logado como admin, abra o DevTools do navegador (F12) →
   aba Network → clique na chamada `equipe` → veja a resposta (Preview/Response) — não deve aparecer
   nenhum campo `passwordHash`.
3. **Webhook sem segredo**: com a API rodando, tente `curl -X POST http://localhost:3333/webhooks/evo -H "Content-Type: application/json" -d "{\"eventType\":\"VENDA\",\"payload\":{}}"` sem nenhum parâmetro — deve voltar `401`, não `200`.
4. **Baixar meus dados**: logado como aluno, vá em "Segurança" → "Baixar meus dados" — deve baixar um
   arquivo `.json` com seu perfil/reservas/compras, sem nenhuma senha.
5. **Cabeçalhos de segurança**: no DevTools → Network → qualquer chamada à API → aba Headers (Response
   Headers) — procure por `x-frame-options`, `x-content-type-options` e `content-security-policy`.
6. **Aluno não entra na gestão**: logado como aluno, digite na barra de endereço a URL de uma tela de
   gestão (ex.: `/gestao/equipe`) — tem que ser bloqueado/redirecionado, nunca mostrar a tela.
7. **Backup**: rode `pnpm backup` no terminal — confira que apareceu um arquivo novo em
   `apps/api/backups/` com a data de hoje no nome.
8. **Corrida de crédito** (opcional, mais técnico): com um aluno de teste com 1 crédito só, abra duas
   abas e tente reservar duas aulas diferentes quase ao mesmo tempo (clicar rápido nas duas) — só uma
   reserva deve ficar confirmada, o crédito nunca deve ficar negativo (confira em `/gestao/dev`, se
   estiver em modo desenvolvimento, ou peça pra eu confirmar pelo banco).

---

## Como este documento funciona

- Cada achado de segurança entra na tabela abaixo (id, área, descrição, severidade, como
  reproduzir, correção, commit).
- Corrigido na ordem: crítico → alto → médio → baixo.
- Depois da primeira passada por todos os 15 itens da seção A, uma segunda passada completa.
- Seção B (bugs e fluxos) e C (modo demonstração) vêm depois da seção A.

## Tabela de achados

| id | área | descrição | severidade | como reproduzir | correção | commit |
|---|---|---|---|---|---|---|
| A1-1 | Autenticação | `bcrypt` rodava com custo (salt rounds) 10, no limite mínimo do que a OWASP recomenda hoje | baixo | ler `apps/api/src/lib/password.ts` antes da correção: `SALT_ROUNDS = 10` | custo elevado para 12, sem impacto perceptível num login interativo | (nesta leva) |
| A1-2 | Autenticação (2FA) | revisado: código de 6 dígitos expira em 10 min, máximo 5 tentativas, guardado com hash — nenhum caminho de criação de sessão (`prisma.session.create`) passa por fora da verificação do 2FA, do cadastro confirmado ou do cookie de "lembrar aparelho" | — (nenhuma falha encontrada) | grep em todo `apps/api/src` por `session.create(` e rastreio dos 3 chamadores de `criarSessaoDireta` | nenhuma correção necessária | — |
| A2-1 | Sessões | trocar a senha ("esqueci a senha") não invalidava sessões nem aparelhos lembrados já existentes — se a troca foi porque outra pessoa tinha acesso à conta, essa pessoa continuava logada | médio/alto | pedir reset de senha de um aluno logado em outro navegador/aparelho lembrado; antes da correção, a sessão antiga e o aparelho lembrado continuavam válidos mesmo após a senha trocar | `requestAlunoPasswordReset` agora chama `sairDeTodosOsAparelhos({ memberId })` logo depois de salvar o novo hash, revogando todas as sessões e aparelhos lembrados | (nesta leva) |
| A2-2 | Sessões/cookies | revisado: sessão expira em 14 dias, logout revoga no servidor (`revokedAt`), cookies de sessão e de aparelho lembrado têm `httpOnly: true`, `sameSite: "lax"` e `secure: NODE_ENV === "production"` | — (nenhuma falha encontrada) | `grep -n "setCookie\|httpOnly\|sameSite\|secure:" apps/api/src/modules/auth/session.ts apps/api/src/modules/auth/device.ts` | nenhuma correção necessária | — |
| A6-1 | CORS/CSRF | revisado: `@fastify/cors` restringe `origin` a `env.APP_URL` (não há `*`) com `credentials: true`; combinado com `sameSite: "lax"` nos cookies, uma requisição de outro site não consegue nem enviar o cookie de sessão (lax bloqueia POST cross-site) nem receber resposta com CORS liberado — não há necessidade de token CSRF separado | — (nenhuma falha encontrada) | ler `apps/api/src/app.ts`, bloco `app.register(cors, ...)` | nenhuma correção necessária | — |
| A3-1 | Autorização (IDOR) | revisado: todo endpoint de aluno/professor usa `request.auth!.memberId`/`staffId` da sessão (nunca da URL/corpo) para o próprio dado, e os services confirmam posse antes de agir (`booking.memberId !== memberId`, `assertTeacherOwnsSession`, etc.) — sem brecha pra acessar/alterar dado de outro aluno trocando id na URL | — (nenhuma falha encontrada) | grep em `request.auth!.memberId` nas rotas de aluno/checkout/agenda + leitura dos services de posse (`booking.service.ts`, `ics.service.ts`, `reviews.service.ts`, `cart.service.ts`, módulo `teacher/*`) | nenhuma correção necessária | — |
| A3-2 | Autorização (IDOR entre unidades) | `enviarCupomVolta` (cupom pra aluno sumido) e `revogarAparelhosDoAluno` recebiam o `memberId` da URL sem checar se o aluno é da mesma unidade de quem está logado — gestão de uma unidade podia mandar cupom ou revogar sessões/aparelhos de aluno de **outra** unidade, só sabendo o id dele | médio (hoje só existe 1 unidade em produção, mas o sistema já é multi-unidade por desenho — ver CLAUDE.md item 19) | `POST /gestao/relatorios/sumidos/:memberId/cupom-volta` ou `POST /gestao/alunos/:memberId/revogar-aparelhos` com o `memberId` de um aluno de outra unidade | ambas as funções agora recebem `unitId` do chamador e comparam com `member.unitId`, devolvendo "não encontrado" se não bater | (nesta leva) |
| A3-3 | Autorização (IDOR entre unidades) | `decidirAjusteHorario` e `decidirSubstituicao` (aprovação de pedido de professor) nunca checavam a unidade do pedido — gestão de uma unidade podia aprovar/rejeitar um ajuste de horário ou substituição de **outra** unidade, só sabendo o id do pedido | médio (mesma observação do A3-2 — multi-unidade é desenho, não uso atual) | `POST /gestao/aprovacoes/ajustes-horario/:adjustmentId` (ou `/substituicoes/:requestId`) com um id de pedido de outra unidade | ambas as funções agora recebem `unitId` do chamador e comparam com `ajuste.session.unitId`/`pedido.session.unitId` | (nesta leva) |
| A5-1 | XSS (armazenado) | `renderTemplate`/`interpolate` (e-mails) trocava `{{placeholders}}` pelo valor **sem escapar HTML** — um nome de aluno ou de convidado ("trazer amigo") contendo `<img src=x onerror=...>` ficava gravado assim no corpo do e-mail; a tela "Caixa de e-mails (dev)" da gestão renderiza esse HTML com `dangerouslySetInnerHTML`, executando o script no navegador do admin que abrisse aquele e-mail | alto (execução de script na sessão autenticada de um ADMIN, via nome de aluno/convidado — vetor de baixo esforço: só precisa de um cadastro ou um "trazer amigo") | cadastrar um aluno (ou convidado) com nome `<img src=x onerror=alert(1)>`, disparar um e-mail que usa `{{nome}}` (ex.: boas-vindas), abrir "Caixa de e-mails (dev)" como admin | `interpolate()` agora escapa (`&`, `<`, `>`, `"`, `'`) cada valor antes de inserir no HTML — o texto fixo do template (escrito pela gestão) não é afetado, só as variáveis | (nesta leva) |
| A9-1 | Webhook do EVO | `POST /webhooks/evo` não exigia nenhum segredo — qualquer um na internet que soubesse a URL podia mandar `{eventType:"VENDA", payload:{idSale:"<id de uma venda Pix pendente>"}}` e confirmar a própria compra (ou a de outro aluno, se soubesse o id) como paga sem pagar nada, já que `confirmarVendaPaga` credita o pacote/plano na hora | crítico (fraude financeira direta, sem autenticação nenhuma) | `curl -X POST $APP_URL/webhooks/evo -d '{"eventType":"VENDA","payload":{"idSale":"<id}}'` sem nenhum cabeçalho/segredo — antes da correção, respondia 200 e confirmava o pagamento | nova variável `EVO_WEBHOOK_SECRET` (`.env.example`, avisado); a rota exige `?secret=...` batendo em tempo constante (`timingSafeEqual`) e recusa com 401 sem o valor certo; `bodyLimit: 10_000` adicionado contra payload gigante; `HttpEvoClient.registerWebhook` documentado para cadastrar a URL já com o segredo embutido | (nesta leva) |
| A4-1 | Validação de entrada | revisado: nenhum SQL cru (`$queryRaw`/`$executeRaw`) em todo o back-end — Prisma parametriza tudo, sem brecha de injeção de SQL; todo endpoint de escrita valida o corpo com Zod antes de tocar no banco; campos numéricos de negócio (preço, créditos, nota, limite de uso etc.) têm `.positive()`/`.min()`/`.max()` nos pontos que recebem dado de fora | — (nenhuma falha encontrada) | grep por `$queryRaw`/`$executeRaw` em todo `apps/api/src`; leitura de todos os schemas Zod em `packages/shared/src/schemas` | nenhuma correção necessária | — |
| A4-2 | Validação de entrada (lógica de cupom) | um cupom `PERCENTUAL` com valor cadastrado por engano acima de 100 (ex.: 150) não tinha limite no cálculo do carrinho — o desconto passava do subtotal e o total do carrinho ficava **negativo** | baixo (precisa de um cupom mal cadastrado pela própria gestão; não é um valor que vem de fora) | criar um cupom `PERCENTUAL` com `valor: 150` e aplicar num carrinho — `totalCents` saía negativo | `descontoCents` agora é sempre limitado ao `subtotalCents` (`Math.min(...)`), não só no tipo `VALOR_FIXO` como já era | (nesta leva) |
| A7-1 | Rate limiting | não havia nenhum limite de requisições por IP em toda a API — só existia trava **por conta** (5 tentativas erradas de senha/2FA). Sem limite por IP, dava pra tentar senha em muitas contas diferentes sem parar, ou espalhar e-mail de "esqueci a senha"/reenvio de código de cadastro pra estourar a cota gratuita do Resend | médio/alto (facilita força bruta distribuída entre contas e abuso de envio de e-mail) | repetir `POST /auth/aluno/login` com contas diferentes, ou `POST /auth/aluno/esqueci-senha` repetidas vezes pro mesmo e-mail — nenhuma das duas tinha limite por IP antes da correção | instalado `@fastify/rate-limit` (v9, compatível com o Fastify 4 do projeto): limite global de 300 req/min por IP em `app.ts`, mais um limite apertado nas rotas sensíveis de `auth.routes.ts` — login/2FA (10/min) e rotas que mandam e-mail — cadastro, reenvio de cadastro, "esqueci a senha", reenvio de 2FA (20/15min, generoso o bastante pra não travar várias pessoas cadastrando da mesma rede/wifi do estúdio) | (nesta leva) |
| A7-2 | Rate limiting (2ª passada) | a 1ª passada só cobriu as rotas de autenticação — o próprio item A7 do SEGURANCA.md também pede limite em **cupom, checkout e endpoints públicos**, que ficaram de fora: `POST /aluno/carrinho/cupom` (força bruta de código de cupom), `POST /aluno/checkout` (replay/clique automatizado) e `POST /experimental/agendar` (rota pública sem login, cria prospect no EVO e manda e-mail) | médio (achado na 2ª passada completa exigida pelo SEGURANCA.md) | nenhuma das 3 rotas tinha `config.rateLimit` antes da correção | `POST /aluno/carrinho/cupom` (20/5min), `POST /aluno/checkout` (10/min) e `POST /experimental/agendar` (5/15min, mais apertado por ser público) — teste de regressão cobrindo a rota pública | (nesta leva) |
| A8-1 | Cabeçalhos de segurança | a API não enviava nenhum cabeçalho de segurança — sem `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`, `Content-Security-Policy` nem `Permissions-Policy` em nenhuma resposta | médio (facilita clickjacking e MIME-sniffing num cenário onde o navegador renderiza algo da API, como o `/docs`) | `curl -I $APP_URL/health` antes da correção não trazia nenhum desses cabeçalhos | instalado `@fastify/helmet` (v11, compatível com o Fastify 4 do projeto) com CSP (`default-src 'self'`, com `'unsafe-inline'` em script/style só pra não quebrar o Swagger UI em `/docs`) + `Permissions-Policy` setado na mão (o helmet 7 não tem mais esse middleware) negando câmera/microfone/geolocalização | (nesta leva) |
| A10-1 | Corrida de crédito (reserva) | `criarReserva` lia o crédito disponível (`pickMembershipForBooking`) e só decrementava bem depois (com uma chamada ao EVO no meio) — duas reservas concorrentes do mesmo aluno, cada uma vendo "1 crédito disponível", podiam as duas decrementar e deixar `creditsRemaining` negativo (aluno usa mais aulas do que pagou) | alto (perda financeira direta, explorável só abrindo duas abas/aparelhos e reservando ao mesmo tempo) | duas chamadas simultâneas a `criarReserva` pro mesmo aluno com 1 crédito só, em aulas diferentes — antes da correção, as duas reservavam e o crédito ia a -1 | decremento agora é atômico e condicional (`updateMany` com `creditsRemaining: { gt: 0 }` na condição) — quem perde a corrida tem a reserva (local e no EVO) desfeita automaticamente, com mensagem clara | (nesta leva) |
| A10-2 | Corrida de cupom de uso único | `MockEvoClient.createSale` conferia o cupom (`findValidCoupon`, checa `usedCount >= maxUses`) e só incrementava `usedCount` **depois** de criar a venda — duas compras concorrentes com o mesmo cupom de 1 uso só podiam as duas passar a conferência e as duas incrementarem, estourando o `maxUses` | alto (cupom de uso único vale pra todo mundo que correr rápido o bastante) | duas compras simultâneas de dois alunos diferentes com o mesmo cupom `maxUses: 1` — antes da correção, as duas eram aprovadas e `usedCount` ia a 2 | reserva do uso do cupom agora é atômica e **antes** de criar a venda (`updateMany` com `usedCount: { lt: maxUses }` na condição) — quem perde a corrida recebe "cupom inválido, expirado ou já utilizado" e nenhuma venda é criada com desconto indevido | (nesta leva) |
| A11-1 | Segredo em resposta da API | `listarEquipe`/`criarUsuarioStaff`/`atualizarUsuarioStaff` (`staff.service.ts`) não usavam `select` — `prisma.staffUser.*` devolvia a linha inteira, **`passwordHash` (hash bcrypt) incluído**, direto na tela "Equipe" da gestão (`GET/POST/PUT /gestao/equipe*`) | alto (hash de senha de professor/gestão exposto em toda tela de Equipe — qualquer ADMIN que inspecione a resposta, ou qualquer ferramenta que capture respostas de rede, vê o hash) | `GET /gestao/equipe` antes da correção trazia `passwordHash` em cada item do array | as 3 funções agora usam `select` explícito (`STAFF_SEM_SENHA`: id/nome/email/papel/ativo/criadoEm) — nunca mais devolvem a coluna | (nesta leva) |
| A11-2 | Segredo em resposta da API | `listarPagos`/`listarInadimplentes` (`reports-financial.service.ts`, usadas por `GET /gestao/relatorios/pagamentos`) usavam `include: { member: true }` — trazia o **`passwordHash` do aluno** aninhado em cada recebível, visível pra ADMIN e FINANCEIRO sempre que o relatório de pagamentos/inadimplência é aberto | alto (mesmo problema do A11-1, mas afeta alunos em vez de equipe, e aparece num relatório usado com frequência) | `GET /gestao/relatorios/pagamentos` antes da correção trazia `member.passwordHash` em cada linha de `pagos`/`inadimplentes` | troca pra `include: { member: { select: { id, name, email } } }` — nunca mais traz a coluna | (nesta leva) |
| A11-3 | Segredos/stack traces | revisado: `.env` nunca foi commitado (gitignored desde sempre), nenhum `console.log`/log do servidor imprime senha/token/segredo, nenhum código lê `error.stack`, e o error handler central (`app.ts`) só devolve `error.message` pra erros `AppError`/Zod/4xx conhecidos — qualquer erro 500 genuíno vira sempre a mesma mensagem fixa ("Erro interno. Tente novamente mais tarde."), nunca o stack trace ou a mensagem crua do erro real | — (nenhuma falha encontrada) | `git log --all -- .env`; grep por `console.log`/`.stack` em todo `apps/api/src`; leitura do `setErrorHandler` em `app.ts` | nenhuma correção necessária | — |
| A12-1 | LGPD — CPF | revisado: nenhuma tela de gestão ou relatório (Excel incluído) lê/mostra o CPF do aluno — o único lugar que grava `cpf` é o próprio cadastro do aluno, digitado por ele mesmo. Não há tela que precise "mascarar" porque não há exibição do CPF em lugar nenhum | — (nenhuma falha encontrada) | grep por `.cpf` em todo `apps/api/src/modules` e no frontend | nenhuma correção necessária | — |
| A12-2 | LGPD — exportações só pra quem tem permissão | revisado: todas as 10 rotas `/gestao/relatorios/*/exportar` já exigem `requireAuth(GESTAO_ROLES)` (ADMIN/FINANCEIRO) — aluno ou professor não acessam | — (nenhuma falha encontrada) | leitura de `management.routes.ts` | nenhuma correção necessária | — |
| A12-3 | LGPD — auditoria de exportação | nenhuma das 10 rotas de exportação de relatório em Excel registrava quem exportou o quê — só ficava nos logs de acesso HTTP (se existissem), não na auditoria do sistema | médio (sem rastro de quem extraiu dados em massa) | `GET /gestao/relatorios/pagamentos/exportar` antes da correção não deixava nenhum rastro na tabela `AuditLog` | nova ação `EXPORTAR` no enum `AuditAction`; helper `logExportAudit()` chamado nas 10 rotas de exportação, registrando quem exportou qual relatório e quando | (nesta leva) |
| A12-4 | LGPD — direito de acesso e exclusão | não existia nenhuma rota para o aluno baixar os próprios dados nem pedir exclusão da conta — só a gestão conseguia agir sobre os dados dele | alto (obrigação legal da LGPD sem atendimento nenhum) | `GET /aluno/meus-dados` e `POST /aluno/solicitar-exclusao` não existiam | novas rotas: `GET /aluno/meus-dados` (perfil + reservas + compras + pacotes/planos + avaliações, nunca o `passwordHash`, registrado na auditoria) e `POST /aluno/solicitar-exclusao` (cria um `DataDeletionRequest` — não apaga na hora, por obrigação legal de guardar registro financeiro; cai como pedido pendente pra gestão decidir em `/gestao/aprovacoes/exclusoes`, mesmo padrão de ajuste de horário/substituição, com checagem de unidade igual ao A3). Tela nova em "Segurança" (aluno) e seção nova em "Aprovações" (gestão), reaproveitando os componentes existentes | (nesta leva) |
| A12-5 | LGPD — política de privacidade e aceite | o cadastro não tinha nenhum aceite de termos — a conta era criada sem o aluno nunca ver nada sobre o que é feito com os dados dele | alto (obrigação legal da LGPD sem atendimento nenhum) | tela de cadastro antes da correção não tinha checkbox nem link de política | `aceitouPoliticaPrivacidade: true` agora é campo obrigatório no schema de cadastro (rejeita com 422 sem ele); texto da política (RASCUNHO, marcado explicitamente "revisar com advogado" — ver `packages/shared/src/legal.ts`) exibido num modal a partir de um link no checkbox da tela de cadastro; `Member.privacyConsentAt`/`SignupVerification.privacyConsentAt` guardam quando foi aceito | (nesta leva) |
| A13-1 | Dependências — Next.js | `pnpm audit` apontou um "Authorization Bypass in Next.js Middleware" **crítico** (afeta `>=14.0.0 <14.2.25`) e vários outros (DoS, SSRF) na versão instalada (14.2.15) | crítico | `pnpm audit` antes da correção | atualizado para `next@14.2.35` — a última versão **estável da linha 14.x** (não dá pra ir pra 15.x nesta rodada: é major, exige reteste completo, fora do pedido do CLAUDE.md de "atualizar o Next.js para a última 14.x"). Build de produção (`pnpm build`) e `typecheck`/`lint` confirmados OK depois da troca | (nesta leva) |
| A13-2 | Dependências — exceljs/unzipper/glob (transitivo) | `exceljs@4.4.0` (geração de .xlsx) traz `unzipper`/`glob` com achados alto/médio no `pnpm audit` — mas `exceljs` já está na última versão publicada (4.4.1 só existe como prerelease) e o código **só grava** arquivos (`workbook.xlsx.writeBuffer()`), nunca lê/descompacta um .xlsx enviado por alguém — a parte vulnerável (leitura/descompactação) nunca é executada pelo nosso uso | baixo (dependência desatualizada, mas o caminho vulnerável não é alcançável no nosso uso) | `pnpm why unzipper` / `pnpm why glob`; leitura de `excel.ts` (só usa a API de escrita) | nenhuma correção segura disponível (não existe versão mais nova do exceljs) — risco real é baixo pelo motivo acima; registrado como pendente/aceito | pendente |
| A13-3 | Dependências — Fastify 4→5 | vários achados alto/crítico do `pnpm audit` em `fastify` (bypass de autenticação em handlers 404 encapsulados, bypass de validação) só têm correção na **major 5.x** — não existe patch dentro da 4.x | alto (sem patch disponível na versão major atual) | `pnpm audit` — `fastify (>=4.0.0 <5.12.2) -> >=5.12.2` | **não aplicado nesta rodada**: migrar pra Fastify 5 exige trocar `@fastify/cors`, `@fastify/cookie`, `@fastify/static`, `@fastify/swagger`/`swagger-ui`, `@fastify/rate-limit` e `@fastify/helmet` (instalados nesta mesma revisão já fixados na major compatível com Fastify 4) pras versões compatíveis com a 5, reler toda a documentação de breaking changes e re-testar a suite inteira — risco real de quebrar algo sem esse esforço dedicado, que é maior que o que cabe numa rodada de "corrigir sem quebrar". Recomendado como tarefa própria, com tempo reservado pra teste manual completo | pendente |
| A13-4 | Dependências — Zod 3→4 | achado alto do `pnpm audit`: Zod pode esgotar memória validando coleções com limites mal configurados — correção só na major 4.x | alto (sem patch disponível na major atual) | `pnpm audit` — `zod (<4.6.6) -> >=4.6.6` | **não aplicado nesta rodada**: Zod 4 muda o formato de erro e várias APIs usadas em todo `packages/shared/src/schemas/*` — exigiria reescrever e re-testar todos os schemas. Mitigação parcial já em vigor: os schemas de entrada do projeto já limitam tamanho de string/array nos pontos mais expostos (ver achados do item A4), reduzindo a chance real de exploração enquanto a migração não é feita | pendente |
| A13-5 | Dependências — Vitest/Vite/Tinypool (dev) | achados críticos (`vitest`, `tinypool`) e moderados (`vite`) só têm correção nas majors 3.x/4.x do Vitest | crítico/alto no relatório, mas risco real baixo | `pnpm audit` — `vitest (<3.2.6) -> >=3.2.6`, `tinypool` | **não aplicado nesta rodada**: são dependências só de desenvolvimento (rodam a suíte de testes, nunca vão para produção) e a vulnerabilidade crítica específica do Vitest exige a UI do Vitest (`vitest --ui`) estar rodando — este projeto nunca usa essa UI. Bump de major (2.x→3.x/4.x) arrisca quebrar a suíte de 153 testes sem uma rodada dedicada de validação | pendente |
| A13-6 | Dependências — @faker-js/faker (dev) | achado alto: `helpers.fake()` pode ser explorado pra execução de código arbitrário — correção só na major 10.x | alto no relatório, mas risco real nulo | `pnpm audit`; grep por `helpers.fake(` em `prisma/seed.ts`/`seed-data.ts` | **não aplicado nesta rodada**: o `faker` só roda em `pnpm seed` (nunca em produção, nunca com dado de usuário) e o método vulnerável (`helpers.fake()`) nunca é chamado em todo o projeto — risco real nulo. Bump de major adiado pra não arriscar quebrar o script de seed sem necessidade | pendente |
| A14-1 | Uploads | revisado: `@fastify/multipart` está instalado mas nunca é registrado em `app.ts` nem usado em rota alguma — `Member.photoUrl` existe no schema (pensado pra uma futura foto de perfil) mas não há nenhuma rota de upload implementada ainda. Não há superfície de upload nenhuma hoje pra validar tipo/tamanho/nome | — (nenhuma falha encontrada — funcionalidade não existe ainda) | grep por `multipart`/`upload` em todo `apps/api/src` | nenhuma correção necessária agora; quando a funcionalidade de foto de perfil for implementada, validar tipo/tamanho, gerar nome aleatório e nunca aceitar extensão executável | — |
| A15-1 | Backup | não existia nenhum script de backup do banco nem instrução de restauração — risco real num servidor que é da cliente | alto (sem isso, perda de dados em caso de falha de disco/erro humano é irreversível) | `find . -iname "*backup*"` antes da correção não encontrava nada | novo `pnpm backup` (`apps/api/scripts/backup.ts`): copia o SQLite (`dev.db`) com timestamp em `apps/api/backups/` (dev) ou roda `pg_dump` pro PostgreSQL (produção); pasta `backups/` nunca vai pro git (tem dado real de aluno). Instruções de restauração (passo a passo, SQLite e PostgreSQL) adicionadas ao `README.md` | (nesta leva) |

## Seção B — Bugs e fluxos

Os fluxos ponta a ponta exigidos (cadastro → compra de créditos → reserva → cancelamento dentro/fora
do prazo → lista de espera → presença → créditos vencidos → financeiro site+balcão → relatórios/Excel)
e os casos de borda (duas pessoas reservando a mesma bike/crédito ao mesmo tempo, EVO fora do ar,
trava diária do EVO, aluno sem créditos, aula lotada) já estão cobertos pela suíte automatizada de 154
testes (construída ao longo de toda a revisão — `apps/api/src/**/*.test.ts`), que passa inteira. Os dois
casos de corrida (reserva com último crédito, cupom de uso único) foram adicionados nesta rodada (item
A10) com teste de regressão específico usando `Promise.allSettled`.

**Verificado manualmente nesta rodada** (com os dois servidores de dev rodando): as 3 páginas novas/
alteradas (`/aluno/cadastro`, `/aluno/seguranca`, `/gestao/aprovacoes`) respondem 200 e renderizam o
conteúdo esperado (checkbox + texto da política no cadastro, confirmado via HTML da resposta).

**Não verificado nesta rodada** — a ferramenta de automação de navegador (Claude in Chrome) não estava
conectada neste ambiente, então não foi possível fazer teste visual/interativo real (clicar, preencher
formulário, tirar screenshot) nem testar os tamanhos de tablet (820×1180 e 1180×820) pedidos. Isso fica
como pendência: antes de apresentar pro cliente, vale abrir o site num navegador de verdade (ou no
próprio tablet) e clicar em cada fluxo pelo menos uma vez, prestando atenção especial nas 3 telas novas
e no layout em 820×1180/1180×820.

## Seção C — Modo demonstração

Novo comando `pnpm demo` (`scripts/demo.mjs`, único item desta revisão que cria funcionalidade nova —
permitido explicitamente pelo próprio `SEGURANCA.md`):

- Recusa rodar se `NODE_ENV=production` (testado: `NODE_ENV=production pnpm demo` aborta com código 1).
- Reseta o banco (`prisma migrate reset --force`) e roda `pnpm seed` (dados realistas: grade da semana,
  18 bikes + bike do professor, pacotes de exemplo, alunos com histórico/conquistas, financeiro do mês).
- Força `EVO_MODE=mock` e `DEV_SKIP_2FA=true` (habilita os 4 botões de entrada rápida).
- Descobre o IP da rede local do notebook (`os.networkInterfaces()`) e sobe a API e o site apontando
  `APP_URL`/`NEXT_PUBLIC_API_URL` pra esse IP (sem isso, o navegador do tablet não conseguiria falar com
  a API por CORS/URL errada) — testado de ponta a ponta: banco resetado e populado, os dois servidores
  subiram, e confirmado via `curl` que tanto `http://<IP-da-rede>:3000` quanto `:3333/health` respondem,
  a faixa "Modo demonstração" aparece no HTML da página de login, o CORS aceita a origem do IP da rede,
  e `/auth/dev/disponivel` confirma os botões de entrada rápida habilitados.
- Faixa discreta "Modo demonstração" no topo (`app/layout.tsx`, `NEXT_PUBLIC_DEMO_MODE=true`), reaproveita
  as cores do design system, sem mudar nada do visual existente.
- Bug encontrado e corrigido durante o teste: a primeira versão passava `-H 0.0.0.0` pro `next dev` via
  `pnpm --filter ... run dev -- -H 0.0.0.0`, que quebrava com `shell: true` (pnpm interpretava `-H` como
  argumento de projeto, não do script). Corrigido removendo a flag — o `next dev` já escuta em todas as
  interfaces de rede por padrão, confirmado pelo teste de `curl` no IP da rede.
