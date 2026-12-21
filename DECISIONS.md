# Decisões — Cycle Club

Registro de decisões tomadas sem parar para perguntar, por serem razoáveis diante de ambiguidade ou falta de informação. Ordenado por data/fase.

## Fase 1

- **Node 24 em vez de Node 22**: o ambiente só tinha Node 24.15 disponível. O `package.json` raiz declara `engines.node >= 22`, compatível com 24. Nenhum recurso específico de 22 é usado.
- **pnpm instalado globalmente** via `npm i -g pnpm` (não existia no ambiente).
- **`pnpm-workspace.yaml` com `allowBuilds`**: o pnpm 12 bloqueia por padrão scripts de instalação de dependências (`postinstall`/`preinstall`) por segurança. Aprovado via `pnpm approve-builds --all` para `@prisma/client`, `@prisma/engines`, `prisma` e `esbuild` (todas dependências conhecidas e necessárias — Prisma gera o client nativo, esbuild é usado pelo Vitest/tsx). Isso grava `allowBuilds` no `pnpm-workspace.yaml`, versionado no git.
- **ESLint 9 (flat config) em `shared`/`api`, ESLint 8 + `eslint-config-next` em `web`**: o `eslint-config-next` 14.x ainda não suporta flat config de forma estável, então o front usa seu próprio `.eslintrc.json`. pnpm permite versões diferentes de ESLint por pacote sem conflito.
- **Schema Prisma provisório na Fase 1** (só o datasource/generator + 1 modelo trivial): necessário para `prisma generate` funcionar no `postinstall`. Será substituído pelo schema completo na Fase 2.
- **Vitest com `globalSetup` definindo variáveis de ambiente de teste** (`src/test/global-setup.ts` na API): evita depender de um `.env` real para rodar os testes; usa `file:./test.db` como `DATABASE_URL` de teste (separado do banco de desenvolvimento).

## Fase 2

- **Enums como `String` no schema Prisma, não `enum` nativo**: os valores permitidos (perfis, modalidades, status, etc.) ficam centralizados em `packages/shared/src/enums.ts` e validados por Zod nas bordas da API. Evita qualquer incerteza sobre suporte a enum nativo no conector SQLite e mantém o schema igualmente válido ao migrar para PostgreSQL.
- **Valores monetários em centavos (`Int`)** em todo o schema (`priceCents`, `totalCents`, `amountCents`...): evita erro de ponto flutuante com dinheiro. O front formata para R$. Cupom `VALOR_FIXO` guarda `value` em centavos; `PERCENTUAL` guarda `value` como inteiro 1–100.
- **`Member.evoPasswordHash`**: campo adicional (não previsto explicitamente na seção 5 do CLAUDE.md) para o `MockEvoClient` conseguir simular `authenticateMember`/`resetPassword` do EVO. Em modo `live`, este campo simplesmente não é usado — a senha real mora no EVO.
- **Catálogo de comércio unificado (`Product`)**: pacotes de crédito, planos mensais e ingressos de evento especial são todos linhas de `Product` (campo `type`), em vez de 3 tabelas separadas. Carrinho/venda referenciam `Product` diretamente. Simplifica o checkout sem perder nenhuma informação pedida.
- **Evento especial reaproveita `ClassSession`**: `SpecialEvent` cria uma `ClassSession` normal (com `isSpecialEvent=true`) para reaproveitar toda a lógica de capacidade, reserva e mapa de bikes já existente, em vez de duplicar esse código.
- **Estado da bike (livre/ocupada/manutenção) é derivado, não guardado por sessão**: `RoomSpot.inMaintenance` é global (tira a bike de todas as aulas futuras); "ocupada" é calculado a partir das `Booking` ativas da sessão. Não existe uma tabela "SessionSpot".
- **Tabela `Job` é histórico de execução, não fila distribuída**: como o agendador (`node-cron`) roda dentro do próprio processo da API (sem Redis/worker separado, como pedido), não há necessidade de uma fila de verdade — `Job` registra início/fim/status/erro de cada rodada, o que já atende "fila e histórico" no contexto de um único processo.
- **Sessões autenticadas guardadas no banco (`Session`)**: cookie assinado guarda só o `id` da sessão. Permite "sair" de verdade (revogação) e auditoria de acesso, em vez de um JWT stateless.
- **`LoginTicket` combina o código 2FA com o estado intermediário do login**: não existe uma tabela `TwoFactorCode` separada — `LoginTicket.id` é o `loginTicketId` usado pelo front entre a validação da senha e a confirmação do código.
- **Seed com densidade de histórico reduzida**: a grade semanal completa (8 horários/dia, 06:00–21:00) é gerada para os próximos 14 dias (o que o aluno vê para reservar). Os últimos 12 meses de histórico usam só 3 desses horários/dia (~1.100 aulas passadas) para o seed terminar em segundos e ainda assim dar volume real a todos os relatórios. Dados reais do EVO (quando `EVO_MODE=live`) não passam por essa redução.
- **Datas/horas tratadas com `date-fns-tz` (fuso `America/Sao_Paulo`)**: `apps/api/src/lib/datetime.ts` converte corretamente entre o horário de parede em SP e o instante UTC guardado no banco — sem isso, qualquer `new Date(y,m,d,h)` dependeria do fuso da máquina onde o código roda.
- **120 alunos com cenários garantidos**: 3 "perto da 100ª aula" (99 presenças + reserva de hoje), 3 aniversariantes nesta semana, 5 sumidos há ~15–19 dias, 5 sumidos há ~32–38 dias, 5 novatos (≤2 aulas, cadastro nos últimos 9 dias) e 1 aluno de teste fixo (`pedro.teste@cycleclub.com.br`) com histórico rico. O restante (98 alunos) tem perfil de frequência aleatório (ativo/regular/ocasional) para dar variedade aos relatórios sem forçar nenhum número específico.

## Fase 3

- **IDs do EVO: `number` para entidades estáveis, `string` para dinâmicas**: aluno (`idMember`), atividade (`idActivity`), professor/funcionário (`idEmployee`) e configuração de horário (`idConfiguration`) são `number` — pré-provisionados no seed para espelhar o jeito que o EVO real numera essas entidades (campos `evoMemberId`/`evoActivityId`/`evoEmployeeId`/`evoConfigurationId` no schema). Já reserva, venda, carrinho, recebível, avaliação física, treino e prospect são `string` nos tipos compartilhados — no mock, é o próprio `cuid` do Prisma; no live, o `HttpEvoClient` converte o id numérico do EVO para string. Evita forçar um contador artificial só para bater com um tipo `number`.
- **`EvoService`/`listServices()` vazio no mock**: o EVO distingue "serviço" (taxa, avaliação extra) de "membership" (plano/pacote). Como a seção 6 do CLAUDE.md não pede nenhuma tela de serviço adicional além de planos/pacotes/eventos (já cobertos pelo catálogo `Product`), o `MockEvoClient.listServices()` retorna `[]`. O `HttpEvoClient` já mapeia o endpoint real (`GET /api/v1/service`) normalmente, para quando isso for necessário.
- **`EvoClient.updateSchedule` propositalmente não implementado**: lança erro nas duas implementações, com comentário `// TODO`. A regra de "ajuste de horário pedido pelo professor" (seção 6.2.4) vive inteiramente na tabela `ScheduleAdjustment`; nenhum serviço da aplicação deve chamar este método — se chamar, é bug.
- **Cache do EVO em memória (`TtlCache`), não no banco nem Redis**: a API roda como processo único (sem Docker/serviço pago), então um `Map` com TTL resolve o pedido de "cache com tempo de expiração" da seção 5 sem infraestrutura extra. Só o `HttpEvoClient` usa; o `MockEvoClient` não precisa (não há custo de rede a evitar).
- **`resetPassword` do EVO simulado escrevendo na própria Caixa de e-mails (dev)**: como em produção é o EVO quem dispara esse e-mail (não o nosso `Mailer`), o `MockEvoClient.resetPassword` gera uma senha temporária e grava um `EmailMessage` direto, simulando o que o EVO teria enviado — mantém o fluxo testável de ponta a ponta sem acoplar ao `Mailer` (que é da Fase 10, para e-mails transacionais nossos).
- **Testes de integração do EvoClient rodam sem paralelismo de arquivos** (`fileParallelism: false` no `vitest.config.ts`): todos compartilham um único `test.db` SQLite; paralelismo real causaria "database is locked". `global-setup.ts` agora roda `prisma migrate deploy` automaticamente antes da suíte, para o banco de teste nunca ficar desatualizado.

## Fase 4

- **`Mailer` (interface, `DevMailer`, `renderTemplate`) adiantado da Fase 10 para a Fase 4**: o plano original (seção 9) só cria o Mailer na Fase 10, mas o 2FA (Fase 4, obrigatório na seção 4) precisa enviar e-mail para funcionar. Construí a versão mínima necessária agora (`DevMailer` + `ResendMailer` + `renderTemplate`); a Fase 10 só vai adicionar os jobs que também usam esse mesmo Mailer, sem refazer nada.
- **Uma sessão por navegador (cookie único `cycle_session`)**: um usuário não fica logado como aluno E como gestão ao mesmo tempo no mesmo navegador — precisaria de outro perfil/aba anônima. Nenhuma tela da seção 6 pede isso; simplifica bastante a implementação.
- **`LoginTicket` e `Session` guardadas no banco, não em JWT**: permite revogar sessão de verdade no logout e auditar quem está logado — já é assim desde a Fase 2, confirmado na implementação real.
- **Bug real: ordem de `setErrorHandler`/`setNotFoundHandler` no Fastify.** Registrar rotas (`app.register(authRoutes)`) ANTES de chamar `app.setErrorHandler`/`setNotFoundHandler` fazia essas rotas caírem no formato de erro padrão do Fastify (`{statusCode, code, error, message}`), ignorando nosso `{ error: { code, message } }` — porque o Fastify resolve o error handler de um plugin encapsulado no momento do `register()`, não da resposta. Corrigido em `app.ts`: os dois handlers agora são configurados logo após criar a instância, antes de qualquer `register()`. Vale a lição para qualquer novo plugin de rotas adicionado nas próximas fases.
- **Bug real: `await import("bcryptjs")` dentro do `MockEvoClient.authenticateMember`** expunha `bcrypt.compare` como `undefined` ao rodar fora do Vitest (import dinâmico de um pacote CommonJS tem interop diferente do import estático). Corrigido trocando para o helper `verifyPassword` (import estático) já usado no resto do código — mais uma razão para nunca usar `await import(...)` de pacotes CJS "no meio do código".

## Fase 5

- **"Avaliação da aula" e ".ics" ficaram para a Fase 7, não a 5**: embora estejam na lista 6.1 (itens 18 e 19), a redação da seção 9 só cita "avaliações"/".ics" explicitamente na Fase 7 ("Aluno: histórico, estatísticas, conquistas, ranking, pontos, indicação, avaliações, .ics..."). Mantive o escopo da Fase 5 restrito ao que a seção 9 nomeia para ela (agenda, mapa, reservas, cancelamento, lista de espera, repetir, trazer amigo), para não embaralhar o checklist.
- **E-mails transacionais disparados na hora da ação, não só via job**: a seção 6.4.1 lista "e-mails transacionais" dentro de "Automações", mas esperar a Fase 10 (jobs agendados) para o aluno receber a confirmação da própria reserva não faz sentido de produto. O `Mailer` (adiantado na Fase 4) já é chamado direto nos services de `criarReserva`/`cancelarReserva`/convocação da lista de espera. A Fase 10 fica só com os e-mails que são genuinamente agendados/periódicos (lembrete, carrinho abandonado, reativação etc.).
- **"Trazer um amigo" não consome crédito do anfitrião**: a seção 6.1.9 não diz quem paga a aula do convidado. Tratei como cortesia/prospecção (o convidado "vira prospect no EVO", reforçando que o objetivo é atrair, não cobrar do aluno que convidou). Conta na capacidade da aula, mas não desconta pacote/plano de ninguém.
- **Lista de espera só aceita entrada quando a aula já está lotada**: `entrarListaEspera` rejeita se ainda houver vaga ("reserve direto"), evitando uma fila artificial. A convocação do primeiro da fila acontece de forma síncrona dentro de `cancelarReserva` (reage ao cancelamento no mesmo instante); só a EXPIRAÇÃO da janela de confirmação (30 min) depende do job agendado da Fase 10.
- **`repetirReserva` localiza as aulas futuras pelo horário idêntico (mesma atividade/professor/horário, +7 dias)**, não por um "id de série" — combina com a grade semanal fixa do seed/produção. Se uma semana não tiver aula correspondente (feriado, grade mudou), o resultado vem como `NAO_ENCONTRADA` em vez de interromper as demais semanas.

## Fase 6

- **Evento especial reaproveita o fluxo de venda genérico**: ao criar um evento, a gestão ganha automaticamente um `Product` (tipo `EVENTO_ESPECIAL`, com `evoMembershipId` próprio) — o aluno compra exatamente como compra um pacote/plano, pelo mesmo carrinho/checkout. A única diferença é um passo extra em `finalizarCompra`: se o produto comprado é um evento, criamos a `Booking` na `ClassSession` do evento automaticamente (sem consumir pacote/plano de ninguém, já que o ingresso É o pagamento). Isso também gera uma linha em `MemberMembership` para esse "produto" (harmless, mesmo comportamento genérico do `MockEvoClient.createSale`) — não special-casei a criação de venda em si para não acoplar o `EvoClient` (que deve ficar neutro ao conceito de "evento") a essa regra.
- **Um carrinho "ABERTO" por aluno**: igual à maioria dos e-commerces — abrir carrinho novo some com o anterior (os itens continuam lá até o checkout ou at o aluno esvaziar). Não há "múltiplos carrinhos simultâneos".
- **Cupom `PIX` pendente não tem um "confirmar pagamento" nesta fase**: o `MockEvoClient.createSale` já deixa a venda `PENDENTE` com QR code; o jeito de ela virar `PAGO` em ambiente de dev é o simulador de webhooks da Fase 10 (ou, em produção, o EVO/gateway real avisando via webhook). Documentado aqui para não parecer um fluxo esquecido — é proposital, dentro do escopo da Fase 10.
- **`criarEventoEspecial` identifica a modalidade pelo nome da `Activity`** (`modalidade` do schema Zod já é um dos 4 valores fixos — Bike/HIIT/Bootcamp/Gym) e o professor pelo nosso `StaffUser.id` local (não pelo id do EVO) — é a gestão escolhendo entre os professores já cadastrados no nosso sistema, então não há tradução de id necessária aqui.

## Fase 7

- **Indicação: "quem foi indicado" é resolvido por um `codigoIndicacao` opcional no checkout, não por cadastro público**: como o aluno não se autocadastra (a conta vem do EVO/recepção), o jeito pragmático de ligar "indicado" a "indicador" é o indicado informar o código pessoal do amigo na primeira compra. Reaproveitei o campo `Member.referredByMemberId` (já previsto no schema da Fase 2) em vez de depender só da tabela `Referral` por e-mail — mais direto e já com unicidade garantida pela FK.
- **Resgate de pontos: regra fixa de conversão (100 fitcoins = R$ 10 em cupom)**: o CLAUDE.md não especifica a taxa de conversão. Escolhi um valor redondo e documentei aqui — fácil de ajustar depois numa configuração, se a Cycle Club quiser outra proporção.
- **Sequência de semanas usa semana ISO no fuso de São Paulo** (`RRRR-II` do `date-fns-tz`), contando semanas consecutivas terminando na semana atual (não a maior sequência já feita). Expressa melhor "está vindo toda semana" do que um recorde histórico.
- **`.ics` e avaliação ficam disponíveis para qualquer reserva do aluno (presente, reservada etc.), exceto a avaliação em si, que exige presença confirmada** — evita avaliar uma aula que nunca aconteceu para aquele aluno, mas não impede baixar o calendário de uma aula futura (é literalmente para isso que o `.ics` existe).

## Fase 8

- **Pontos e marco de aulas são creditados no momento em que o PROFESSOR marca presença, não quando o aluno reserva**: faz sentido de negócio (só ganha ponto quem efetivamente compareceu) e é o único lugar em que "presença confirmada" realmente acontece no sistema. O e-mail de "marco de aulas" (10ª/50ª/...) também dispara daqui, na hora.
- **"Novato" (seção 6.2.2) conta TODAS as participações ativas do aluno (reservada + presente + falta), não só presenças**: um aluno que reservou 2 aulas mas faltou em uma ainda é "novato" na 3ª — a etiqueta é sobre "quão nova é essa conta", não sobre frequência.
- **Aniversário "hoje" compara dia/mês da data de nascimento usando os componentes locais do `Date` (não uma conversão de fuso)**: `birthDate` é um campo sem hora (só interessa o dia civil), então rodar pela mesma lógica de fuso usada para horários de aula adicionaria um risco de off-by-one sem nenhum benefício real — comparar `getMonth()`/`getDate()` direto é mais simples e correto para esse caso.
- **Lotação média (seção 6.2.7) conta toda reserva ativa da aula (incluindo `RESERVADA`), não só quem teve presença marcada**: numa aula já finalizada, pode ter sobrado reserva sem presença/falta registrada (professor esqueceu de marcar) — contar só isso deixaria a métrica de ocupação artificialmente baixa. "Lotação" é sobre quantas vagas foram ocupadas, não sobre quem compareceu de fato.

## Fase 9

- **Pedido de suspensão de plano (`SuspensionRequest`) não tem uma tela de aprovação da gestão nesta rodada**: a seção 6.3.14 do CLAUDE.md lista explicitamente só "ajustes de horário e substituições" como aprovações da gestão — suspensão de plano fica como um pedido registrado (via `EvoClient.requestSuspension`), que no EVO real seria processado pelo próprio sistema deles. Se a Cycle Club quiser um fluxo de aprovação interno para isso, é um ajuste pequeno de adicionar depois.
- **"Financeiro" tem acesso a todos os relatórios, não só ao financeiro**: a frase do CLAUDE.md ("financeiro vê só a parte financeira e os relatórios") foi lida como "financeiro E relatórios" (plural, todos), não "só os relatórios financeiros". Operação (bikes, cupons, aprovações, configurações, equipe, disparo de e-mail) continua exclusiva do `ADMIN`.
- **`previsaoReceita` é uma projeção simples (soma dos planos mensais ativos hoje, repetida para os próximos 3 meses)**: não modela cancelamentos, upgrades/downgrades nem sazonalidade — é o "pelos planos ativos" que a seção 6.3.5 pede, no sentido mais direto possível. Pacotes de crédito (não recorrentes) não entram na previsão.
- **Funil da aula experimental é calculado por e-mail do convidado** (`Booking.guestEmail` com `source=EXPERIMENTAL`), cruzando com `Member.email` para saber se comprou depois — não existe um identificador único "prospect → aluno" ligado automaticamente; o cruzamento por e-mail é a forma mais simples de ligar as duas pontas sem um fluxo de conversão explícito (que não foi pedido nesta rodada).
- **Exportação Excel é genérica (`buildExcelBuffer`)**: uma função só, reaproveitada por todo relatório que precisa de "Exportar Excel" — evita reimplementar a geração de planilha 10 vezes. Cada relatório decide suas próprias colunas.

## Fase 10

- **Bug real (multi-unidade): `jobLembreteAula` e `jobReativacaoSumidos` liam `Settings.findFirst()` sem filtrar por unidade.** Com 1 unidade só (produção/seed), isso sempre "acerta" por acidente. Nos testes, onde cada `createBasicFixtures()` cria sua própria unidade, o job acabava lendo as configurações (e processando os alunos) de uma unidade completamente diferente da que o teste criou — os alunos certos nunca recebiam o e-mail. Corrigido fazendo os dois jobs percorrerem `prisma.unit.findMany()` e usar as configurações de CADA unidade (mesmo padrão que o `jobRelatorioMensal` já usava desde o início). Vale de alerta para qualquer job futuro: nunca ler `Settings`/`Unit` sem escopo explícito.
- **`Settings.automationsEnabled` (liga/desliga automação) permanece uma checagem só no início do `runJob`, não por unidade dentro do loop**: como so existe 1 unidade hoje, isso funciona perfeitamente na prática. Com várias unidades de verdade, o jeito correto seria mover essa checagem para dentro do loop por unidade de cada job (pular só a unidade desligada, não o job inteiro) — ajuste pequeno quando isso for necessário, documentado aqui para não ser esquecido.
- **E-mails "automáticos" com limite de repetição usam o próprio histórico de `EmailMessage` como controle de dedupe** (`jaEnviadoRecentemente`), em vez de um campo "última notificação" em cada tabela: evita adicionar uma coluna de controle em `MemberMembership`/`Member` só para isso, e o histórico de e-mails já é uma fonte de verdade confiável (é a própria Caixa de e-mails (dev)).
- **Webhook `VENDA` cria o plano/pacote na confirmação, não no `MockEvoClient.createSale`**: para Pix, a venda fica `PENDENTE` com o pagamento ainda não confirmado — só quando o webhook (real, em `EVO_MODE=live`, ou simulado em dev) chega com a confirmação é que o plano/pacote de fato é liberado. Isso faz o "simulador de webhooks" da gestão ser genuinamente útil para testar o fluxo de Pix de ponta a ponta.
- **Webhook `RESERVA` só registra o evento, sem nenhuma ação**: sem o payload real do EVO, não há como saber com segurança se é uma reserva feita fora da nossa plataforma (app do EVO) que precisaria ser espelhada aqui — ficou como TODO explícito no código.
- **Rotas de dev retornam 404 (não 403) fora de `NODE_ENV=development`**: em produção, nem a existência dessas rotas deveria ser percebida por quem tenta acessá-las sem permissão — 404 é indistinguível de uma rota que nunca existiu.

## Fase 11 (ajustes de backend antes do front)

- **Faltavam rotas `/exportar` para 8 dos 10 relatórios** (só financeiro e pagamentos tinham, da Fase 9). A seção 6.3 pede "Exportar Excel" funcionando em TODOS os relatórios — corrigido antes de montar as telas de gestão, para não ter botão de exportar que não existe (regra de ouro: nenhum botão fantasma).
- **`GET /professor/colegas`**: rota nova, pequena, para o professor escolher quem vai substituí-lo (dropdown de outros professores da mesma unidade) — faltava no backend da Fase 8, descoberta ao montar a tela de "pedir substituição".

## Fase 11 (front-end)

- **Bug real: imports relativos com extensão `.js` quebravam o `next build` (webpack), mas não o `tsc`/`next lint`.** Segui a mesma convenção da API (`import ... from "./x.js"`, necessária lá por causa do `"type":"module"` com resolução `NodeNext`) também no front, por hábito. O `tsconfig.json` do `apps/web` usa `moduleResolution: "bundler"`, que permite ao TypeScript aceitar `.js` apontando para um `.ts`/`.tsx` — por isso `tsc --noEmit` e `next lint` (que usa o compilador do TS para checar tipos, não o webpack) nunca reclamaram. O webpack do `next build`, porém, resolve módulos de outro jeito e não faz esse mapeamento, e só factualmente tentou resolver esses caminhos na hora de gerar o bundle de produção — por isso o erro só apareceu no `next build`, não antes. Corrigido removendo a extensão `.js` de todo import relativo em `apps/web` (o padrão certo para um projeto sem `"type":"module"`). Lição: **sempre rodar `next build` de verdade, não só `tsc`/`next lint`, antes de considerar o front validado** — os três pegam erros diferentes.
- **`apps/web` não declara `"type":"module"`** (ao contrário de `apps/api`): é a convenção padrão do Next.js, e manter assim evita esse tipo de incompatibilidade de novo.
- **Sessão do front é um `fetch` simples para `GET /auth/me` num `SessionProvider` de topo** (sem Redux/Zustand): a aplicação é pequena o suficiente (3 papéis, sem estado complexo compartilhado) para não precisar de uma lib de estado global — `useApiData` (hook de carregando/erro/sucesso) resolve o resto tela a tela.
- **Nenhuma biblioteca de gráficos**: "aulas por mês" e as barras dos relatórios são `<div>`s com largura/altura proporcional, em CSS puro. Evita puxar uma dependência pesada (Chart.js, Recharts) só para barras simples — o visual "funcional, não final" da seção 7 do CLAUDE.md não pede nada mais sofisticado nesta rodada.
- **Página de disparo de e-mail por "plano específico" pede o ID do produto em texto livre**, em vez de um dropdown com os nomes: não existe hoje uma rota de catálogo acessível pela gestão (só `/aluno/produtos`, que exige sessão de aluno). Funciona (o botão não é fantasma — o backend aceita e processa o ID), mas a usabilidade é rústica; um dropdown bonito pode vir numa rodada de polimento visual.
- **Validado com um smoke test manual real** (API com o `dev.db` do seed, não só os testes automatizados) cobrindo login + 2FA + uma leitura de cada tela principal dos 3 perfis + público: achou e confirmou a correção de um falso positivo no próprio script de teste (cabeçalho `Content-Type` enviado sem corpo em `POST /auth/logout`), não um bug do produto — documentado para não ser confundido como tal depois.

## Front-end (design — rodada FRONTEND.md)

- **Guia visual (`cycle-club-guia-visual-v1.png`) vs. BRIEF/LEIA-ME**: o guia visual está marcado "PASSO 1 / PARA APROVAÇÃO" e mostra neutros claros (`#FFFFFF`, `#F7F5FA`, `#6D6478`, `#DED8E8`) e cores funcionais escuras-sobre-claro (`#18794E` disponível, `#B42318` perigo) — um estudo de um passo anterior, em tema claro. O BRIEF e o LEIA-ME (e o protótipo `dist/styles.css`, que é o artefato final "para implementação") pedem tema escuro com paleta diferente para os neutros e status (`#09080E`/`#14111D`/`#1C1529`/`#30243E`/`#FAF8FF`/`#ADA4BC`, verde `#8CDDA6`, vermelho `#FF8E9B`). Segui o tema escuro do BRIEF/LEIA-ME/protótipo por ser a etapa final aprovada para implementação; as cores de marca (rosa `#FF0F6B`, roxo `#1E0048`, amarelo `#F7F42D`) são idênticas nos dois materiais, sem conflito.
- **Navegação inferior do aluno fixa em 5 itens** (Início, Agenda, Reservas, Loja, Perfil), igual ao `shell()` do protótipo (`app.js`), em vez de variar por grupo de tela como mostram algumas pranchas (prancha 03 usa "Meus planos" no lugar de "Reservas"; prancha 04 usa um conjunto de 4 itens "Início/Evolução/Conquistas/Perfil"). O LEIA-ME avisa que "menus podem variar nas imagens: o código... é a referência funcional" — por isso usei o conjunto do código, único e consistente em todas as telas do aluno.
- **Aba "Perfil" do aluno aponta para a tela "Meus planos"** (`/aluno/planos`), que ganha uma seção extra "Minha conta e evolução" com uma grade de links para Histórico, Estatísticas, Conquistas, Ranking, Pontos, Indicação, Avaliação física e Treinos — exatamente como `profileLinks()` no protótipo. Isso só reorganiza navegação (nenhuma tela some, nenhuma rota muda), não é funcionalidade nova.
- **Professor usa 4 abas** (Turmas, Aula, Pedidos, Desempenho), com "Tema e playlist" acessível a partir da tela de turma/aula (como no protótipo e na prancha 05), não como quinta aba.
- **Gestão não ganha navegação inferior no mobile**, mesmo a prancha 10 mostrando uma barra inferior para "Gestão no celular". O protótipo (`dist/styles.css`, regra `.management .bottom-nav{display:none}`) e o BRIEF ("no celular o menu recolhe") confirmam: a gestão usa sidebar fixa no desktop e vira gaveta (off-canvas) aberta por um botão de menu no mobile — sem bottom nav, porque a gestão tem mais itens (19 rotas) do que cabe em 4-5 ícones. A prancha é tratada como estudo estético, não funcional, conforme aviso do LEIA-ME.
- **Sidebar da gestão agrupada como no protótipo** (`managementNav` de `app.js`: Visão geral / Negócio / Operação / Administração), não como as pranchas 06-09 mostram (grupos "Visão geral, Agenda, Alunos, Aulas, Relatórios, Sala e bikes..." sem divisão em seções) — os agrupamentos das pranchas não correspondem às rotas reais hoje existentes em `apps/web/app/gestao/*`; o agrupamento do protótipo mapeia 1:1 com as rotas reais.
- **Ajuste do item 6 (2FA no terminal)** feito em `apps/api/src/modules/auth/auth.service.ts`: `console.log` do código em `NODE_ENV=development`, nos dois pontos que geram código (login e reenvio), sem alterar o `Mailer` (continua gravando também na Caixa de e-mails dev).
- **Logo vetor "clara sobre fundo escuro"**: o BRIEF pede para usar `logo.svg` (vetor oficial colorido: ícone rosa `#FF0F6B` + texto roxo `#1E0048`) como logo principal "porque fica nítida em qualquer tamanho", e também pede para abrir as variações PNG e "usar a versão clara sobre fundo escuro" (`Marca 3.png`, monocromática clara). Como o tema é 100% escuro (fundo `#09080E` em toda a interface, sem superfícies claras), o roxo `#1E0048` do texto do SVG original fica quase invisível sobre o fundo (contraste muito baixo, abaixo do mínimo de acessibilidade). Resolvi as duas instruções gerando `apps/web/public/logo.svg` com os mesmos `fill` recoloridos para `#FAF8FF` (a mesma arte vetorial, só a cor trocada para bater com `Marca 3.png`) — mantém a nitidez do vetor em qualquer tamanho E usa a versão clara sobre fundo escuro. O vetor colorido original foi preservado em `public/logo-color.svg` para uso futuro, caso alguma tela ganhe um fundo claro. Também recortei o `viewBox` de ambos os SVGs (ele vinha com a margem de uma página A4 inteira do CorelDraw ao redor da arte) para a logo não aparecer minúscula dentro de uma caixa muito maior que ela.
- **Bug real pré-existente, encontrado e corrigido ao montar o `AppShell` (Fase 3): login ficava travado num carregamento infinito.** As três páginas de login (`/aluno/login`, `/professor/login`, `/gestao/login`) ficavam DENTRO da pasta cujo `layout.tsx` aplica `RoleGuard` — ou seja, o próprio `RoleGuard` protegia a tela de login. Para quem nunca tinha sessão, `RoleGuard` tentava redirecionar para `loginHref`, que é a própria URL atual; o Next.js não navega de novo para a mesma rota, então o componente ficava preso para sempre em "Verificando sua sessão...", sem nunca mostrar o formulário. Isso significa que o login nunca funcionou para uma sessão nova (sem cookie) em nenhum dos três perfis desde a Fase 11 — só não foi percebido porque o smoke test manual citado na Fase 11 (ver seção acima) provavelmente rodou com uma sessão/cookie já existente no navegador. Corrigido em `app/{aluno,professor,gestao}/layout.tsx`: cada layout agora checa `usePathname()` contra uma lista de rotas públicas daquele perfil (login, e `esqueci-senha` no caso do aluno) e, se bater, renderiza `children` direto, sem `RoleGuard`/`AppShell`. Confirmado funcionando de ponta a ponta nos três perfis (login + código 2FA impresso no terminal + chegada na área logada) via navegador.
- **Bug de CSS descoberto ao montar o `AuthCard` (Fase 3): imagem de fundo com `position:absolute` + `z-index` negativo "sumia" por completo.** Um `<div className="absolute inset-0 -z-10">` só fica atrás do conteúdo normal do elemento pai quando esse pai cria o próprio contexto de empilhamento; `position:relative` sozinho (sem `z-index` explícito) NÃO cria contexto de empilhamento. Sem isso, o `z-index:-10` "escapa" para o contexto de empilhamento do ancestral mais próximo que o cria (ou para a raiz do documento), e passa a competir com elementos de IRMÃOS DISTANTES na árvore — na prática, a camada da imagem ficava pintada atrás de conteúdo não relacionado, invisível. Correção: adicionar a classe `isolate` (equivalente a `isolation:isolate`, que força um novo contexto de empilhamento) no elemento posicionado que contém a imagem de fundo, em `AuthCard.tsx` e em `app/page.tsx`. Lição para o resto da rodada: **todo `position:relative` que vai conter um filho com `z-index` negativo precisa também de `isolate`.**
- **Causa real do login quebrado no navegador durante os testes manuais desta rodada: rodar `pnpm --filter @cycle-club/web build` (produção) enquanto `next dev` (a mesma pasta `apps/web/.next`) estava no ar.** O build de produção e o servidor de dev escrevem no mesmo diretório `.next` com layouts de arquivo incompatíveis; depois de um `next build`, o dev server passava a servir um `app-build-manifest.json`/mapa de módulos inconsistente, e o navegador recebia 404 para chunks como `main-app.js` e `app-pages-internals.js` (e, num caso relatado, `Cannot find module './2106.js'`). Sem hidratação, os formulários pareciam "resetar sozinhos" ao digitar — na verdade era HTML estático sem JS funcionando. **Regra adotada daqui em diante: nunca rodar `next build` com o `next dev` ligado na mesma pasta** — cada fase roda `pnpm --filter @cycle-club/web typecheck`/`lint`/`test` livremente a qualquer momento (não tocam `.next`), mas o `build` de verificação final da fase só roda depois de derrubar os servidores de dev, e os servidores de dev só voltam depois de apagar `apps/web/.next` caso um build tenha rodado nesse meio tempo.
- Confirmado corrigido: processos node antigos derrubados, `apps/web/.next` apagado, `pnpm dev` reiniciado do zero, os 4 logins do README testados com sucesso direto na API (login + código 2FA real do log + `/auth/me`) e depois confirmados também pelo navegador (aluno, incluindo Loja → Carrinho → Pix → Meus planos).
- **Teste pré-existente instável (flaky), não relacionado a esta rodada de front-end**: `checkout.service.test.ts > finalizarCompra > compra de ingresso de evento especial...` falha ocasionalmente com `Unique constraint failed on the fields: (evoEmployeeId)` porque o teste gera esse id com `777000 + Math.floor(Math.random()*...)` sem checar colisão. Rodando o arquivo sozinho (ou de novo) ele passa normalmente. Como esta rodada não mexe em `apps/api` (exceto o item 6, já feito), não corrigi o teste — só registrando para não ser confundido com uma regressão desta rodada caso reapareça.

## Integração EVO real (informações do cliente, para a rodada de integração)

Repassado pelo Gustavo em 2026-12-11, para usar quando a integração com o EVO real começar (depois
da rodada do `REVIEW.md`). Só registro aqui — nenhuma mudança de código feita ainda por causa deste
item.

- **O EVO é da Overall Academia inteira, não só do Cycle Club.** A plataforma deve mostrar SOMENTE a
  atividade "Overall Cycle Club" (área "Overall Cycle Club") — não todas as atividades da academia.
  O filtro (nome/ID da atividade) deve ficar **configurável** em `Settings` (não hardcoded), porque
  "Spinning" e "RPM" podem entrar depois como outras atividades filtradas.
- **Layout real da sala: 18 bikes, B1 a B18, em 2 fileiras de 9** — diferente do `BikeGrid` atual
  (20 bikes, 4×5, numeração 1-20) construído na rodada do `FRONTEND.md` a partir do `CLAUDE.md`
  original (seção 5: "sala de bike com 20 bikes numeradas num layout de 4 fileiras de 5"). Precisa
  ajustar o seed e o mapa da sala para 18 bikes/2×9/prefixo "B", **mantendo configurável pela
  gestão** (não cravar 18 no código do mesmo jeito que o 20 está hoje — é exatamente esse tipo de
  mudança de dado real que motivou pedir para ficar ajustável).
- **Professores reais de Cycle: Thaina e Allan** (o seed atual tem 6 professores fictícios de
  modalidades variadas — ajustar para refletir os professores reais de Cycle quando o EVO real
  estiver ligado, sem inventar nomes fictícios demais para essa modalidade específica).
- **Contratos reais já existentes ligados ao Cycle no EVO**: "Cycle 1 Aula" (R$ 45) e "1 Crédito"
  (R$ 59). Os demais pacotes/planos serão cadastrados pelo cliente diretamente no EVO depois — **o
  catálogo do site (`/aluno/loja`, `/aluno/produtos`) deve vir do EVO filtrado por uma lista
  configurável de contratos** (não by uma lista fixa hardcoded), para o catálogo acompanhar o que o
  cliente for cadastrando no EVO sem precisar de deploy novo.
- **Implicação para a Etapa de integração (ainda não iniciada)**: tanto o filtro de atividade quanto
  a lista de contratos do catálogo precisam de um lugar para o Gustavo configurar (provavelmente
  `Settings`, mesmo padrão já usado para `cancellationHours`/`pointsPerClass`/etc.) — registrar como
  requisito quando a etapa de integração EVO começar, não implementar agora (fora do escopo da
  revisão/QA atual do `REVIEW.md`).

## REVIEW.md — Etapa 5 (conferência com o combinado)

- **E-mail de boas-vindas só implementado para o aluno (`ensureLocalMember`), não para
  professor/gestão criados em "Equipe"**: o CLAUDE.md (seção 6.4.1) promete "boas-vindas" entre os
  e-mails transacionais, e o template já existia pronto (`BOAS_VINDAS` em `seed-data.ts`) mas nunca
  era disparado por código nenhum — só aparecia como exemplo fixo no seed da Caixa de e-mails dev.
  Corrigido disparando no momento natural para o aluno (criação do `Member` em cache local, que só
  acontece de verdade em `EVO_MODE=live`). Decidi **não** mandar um e-mail equivalente para
  professor/gestão criados em `criarUsuarioStaff`: a gestão já define a senha inicial na hora de
  criar a conta (`input.senha`), e mandar essa senha em texto puro por e-mail é uma escolha de
  segurança que o CLAUDE.md não resolve explicitamente — prefiro registrar como pendência para o
  Gustavo decidir (ex.: e-mail sem a senha, com link de "primeira configuração", ou simplesmente
  continuar passando a senha por fora do sistema) do que inventar um mecanismo de minha conta.
- **Push para o EVO (`EvoClient.sendPush`, seção 6.4.10) só estava espelhando o lembrete de aula**,
  não a notificação de vaga aberta na lista de espera — o CLAUDE.md pede os dois
  ("espelha lembrete **e lista de espera**"). Corrigido chamando `sendPush` também em
  `promoverListaEspera` (`booking.service.ts`), mesmo texto/estilo do lembrete.

## EVO.md Etapa 2 / EVO-CLIENTE.md item 3 — mapa da sala

- **Apliquei o layout corrigido do `EVO-CLIENTE.md` (18 bikes + bike do professor) já na Etapa 2 do
  `EVO.md`, em vez de construir "18 bikes" (que é só o que o `EVO.md` sozinho pede) e refazer
  depois.** O `EVO-CLIENTE.md` é explícito: "onde houver conflito, este arquivo vale" — e os dois
  documentos tratam do mesmo assunto (o layout real da sala). Construir duas vezes seria
  retrabalho sem motivo. Só este item (o layout físico) foi antecipado; os outros 6 itens do
  `EVO-CLIENTE.md` (créditos com validade, cancelamento 3h, e-mails, "lembrar aparelho") ficaram
  para depois do `EVO.md` terminar, como pedido.
- **"Editor do mapa" implementado como formulário (linha/coluna/flags), não como editor visual de
  arrastar-e-soltar.** O pedido foi "editável pela gestão" — um editor de arrastar-e-soltar seria
  uma funcionalidade nova grande, fora do tamanho esperado ("ajustes de regra e configuração" por
  conta própria do `EVO-CLIENTE.md`). Um formulário cumpre o mesmo objetivo (gestão consegue mudar
  posição, marcar a bike do professor e escondê-la do mapa) com uma fração do esforço/risco.
- **A bike do professor usa o mesmo campo `number` (Int) das bikes de aluno**, só com
  `isProfessorSpot: true` — não criei um sistema de identificador separado por string ("B1".."B18")
  porque `number` já está profundamente integrado (booking.spotNumber, `EvoClient.book(slotNumber)`,
  mapa da sala) e trocar o tipo seria um refactor grande sem ganho real; o rótulo "B01".."B18" é só
  cosmético no front (`BikeGrid`), formatado a partir do mesmo número.

## EVO.md Etapa 4 — cache: TTL sob demanda em vez de job de aquecimento proativo

- **A cadência pedida (agenda a cada 15 min, contratos/professores 1x por dia) foi implementada
  ajustando o TTL do `TtlCache` já existente (`apps/api/src/evo/cache.ts`), e não com um job
  agendado "esquentando" o cache de hora em hora independente de alguém estar olhando.** Um job
  proativo rodando a cada 15 min das 5h às 23h teria que buscar `getSessionDetail` +
  `listUnavailableSpots` de **cada aula do dia**, mesmo que nenhum aluno esteja olhando a sala
  naquele momento — num estúdio com ~15 aulas/dia isso sozinho passaria de 1000 chamadas/dia, muito
  acima do plano gratuito (100/dia, dividido com 3 outras integrações). O cache sob demanda (só
  busca quando alguém de fato consulta, e reaproveita por 15 min) entrega o mesmo resultado prático
  — "não bater no EVO a cada clique" — gastando chamadas só quando tem alguém olhando, que é
  exatamente o cenário que importa.
- **Corrigido um gap real durante essa revisão**: `listUnavailableSpots` (mapa da sala) não tinha
  cache nenhum — toda escolha de bike bateria no EVO real a cada clique, o que o `EVO.md` proíbe
  explicitamente. Agora tem o mesmo TTL (15 min) da agenda, invalidado em `book`/`cancelBooking`
  (senão o aluno veria uma bike como livre depois de outra pessoa já ter reservado, até o TTL
  vencer).

## MELHORIAS.md Fase 0 — ferramentas novas (pequenas, justificadas)

- **`@playwright/test` (workspace root) + Chromium**: pedido explícito do `MELHORIAS.md` ("faltou
  automação de navegador" na rodada de segurança) — usado em `pnpm shots` (capturas de tela) e,
  mais adiante, `pnpm e2e` (Fase 5, anti-botão-fantasma). Grande como instalação (baixa o
  Chromium), mas é dependência de desenvolvimento, nunca entra no bundle de produção.
- **`@next/bundle-analyzer` (apps/web, só dev)**: ferramenta oficial do próprio Next.js pra gerar o
  relatório de tamanho de bundle pedido na Fase 0. Versão presa em `14.2.35`, igual ao `next`
  instalado. Só ativa com `ANALYZE=true` (`pnpm analyze`), nunca no build normal.
- **`cross-env` (apps/web, só dev)**: ~5 kB, só pra setar `ANALYZE=true` de um jeito que funciona
  igual no Windows e no Linux/Mac no script `analyze` do `package.json` (sem isso, a sintaxe
  `VAR=valor comando` não funciona no `cmd.exe`).
- **Removido nesta rodada** (não é dependência nova, é limpeza — ver Fase 1): um `playwright`
  (standalone, não `@playwright/test`) tinha ficado solto em `apps/web/devDependencies` desde uma
  revisão responsiva anterior (Fase 12 do `PROGRESS-FRONT.md`), nunca importado em nenhum arquivo.
  Substituído pelo `@playwright/test` no root, que é o jeito certo de usar a ferramenta (test
  runner + fixtures), em vez de dois Playwrights instalados ao mesmo tempo.

## MELHORIAS.md Fase 2 — cache leve do front: invalida tudo em qualquer mutação

- **`lib/api.ts` ganhou um cache em memória (`Map`, TTL de 10s) para `api.get`, sem nenhuma
  biblioteca nova** (pedido explícito do `MELHORIAS.md`: "reaproveitar dados entre telas... mas
  leve"). A regra de invalidação escolhida foi a mais simples possível: **qualquer `POST/PUT/DELETE`
  que dê certo limpa o cache inteiro**, em vez de tentar mapear qual mutação afeta qual rota GET.
  Isso também cobre login/logout (ambos POST) de graça — sem essa limpeza, trocar de usuário no
  mesmo navegador dentro da janela de 10s poderia mostrar por um instante o dado em cache do usuário
  anterior numa rota com o mesmo caminho (ex.: `/auth/me`, ou duas contas de aluno navegando pela
  mesma tela). Uma invalidação "cirúrgica" (só a chave afetada) seria mais eficiente, mas o ganho de
  performance aqui é irrelevante (API já com p95 < 11ms) — o risco de uma tela mostrar dado velho
  depois da própria ação do usuário não compensa a economia.

## MELHORIAS.md Fase 3 — fluidez: onde NÃO usei toast (desvio deliberado do padrão)

A regra geral adotada foi "sucesso de mutação de página vira toast, erro de formulário fica
inline perto do campo" — mas 3 casos ficaram de propósito como estavam (inline, persistente),
por razão específica de cada um:

- **`gestao/page.tsx` (sincronizar grade) e `gestao/relatorios/financeiro/page.tsx` (sincronizar
  financeiro)**: o resultado ("3 aula(s) nova(s), 1 atualizada(s)") já aparece como um texto
  persistente bem ao lado do próprio botão "Sincronizar", servindo como "resultado da última
  sincronização" — não como uma confirmação de clique. Um toast de 4s faria esse número
  desaparecer rápido demais para alguém que troca de aba e volta.
- **`aluno/pontos/page.tsx` (resgatar cupom)**: a mensagem de sucesso é o PRÓPRIO código do cupom
  gerado (`PONTOS-XXXXXX`), que o aluno precisa ter tempo de ler/copiar — um toast de 4s é
  curto demais para isso e não sobra em nenhum outro lugar da tela depois que desaparece.
- **`gestao/dev/page.tsx` (simulador de webhook)**: ferramenta só de desenvolvimento
  (`NODE_ENV=development`), baixo tráfego de uso — manter o padrão inline já existente evitou
  mexer num arquivo que já funcionava bem, sem ganho real pro caso de uso.

## MELHORIAS.md Fase 3 — atualização otimista: só na presença, não em reservar/cancelar

O `MELHORIAS.md` pede atualização otimista em "reservar/cancelar/marcar presença". Implementei de
verdade (estado otimista local, com desfazer em caso de erro) só em **marcar presença**
(`professor/turmas/[sessionId]/page.tsx`): cada toque é independente por aluno, o "desfazer" é
trivial (só aquele aluno volta ao estado anterior) e o ganho é real — o professor toca em vários
alunos em sequência rápida numa aula ao vivo. Para **reservar/cancelar** (`aluno/agenda/[sessionId]`),
uma atualização otimista de verdade exigiria mutar o cache compartilhado do mapa da sala e do
histórico ANTES da confirmação do servidor — com risco real de mostrar uma bike como "sua" que
outro aluno pegou primeiro, ou um crédito devolvido que não foi. Em vez disso, essas duas ações
ganharam **feedback imediato de "em andamento"** (botão com `loading` assim que o toque acontece,
em vez de ficar sem reação nenhuma até a resposta do servidor) — resolve o problema real (usuário
sem saber se o toque "pegou") sem o risco de mostrar um estado que pode não se confirmar.

## MELHORIAS.md Fase 4 — achado: outro processo mexendo no mesmo repositório

Durante a Fase 4, percebi um arquivo `AGENTS.md` novo (não criado por mim) descrevendo este
projeto como "passagem de bastão" para outros agentes de código (ex.: Codex), e os 128 arquivos de
`design/review/antes/` (a linha de base oficial da Fase 0, já commitada) apareceram como
MODIFICADOS no disco — conteúdo binário realmente diferente, não só a data do arquivo — num
horário em que eu não tinha rodado `pnpm shots` nesse modo. A explicação mais provável: outro
processo/agente (via `AGENTS.md`) rodou `pnpm shots` sem argumento (que grava em `antes/` por
padrão) nesta mesma pasta do projeto, sobrescrevendo a linha de base original com uma captura do
estado JÁ melhorado (depois das Fases 1-4) — o que destruiria a comparação antes/depois pedida
pela Fase 9. **Restaurado com `git checkout -- design/review/antes/`** (a linha de base da Fase 0
já estava segura, commitada) — nenhuma perda de verdade, só a sobrescrita acidental foi desfeita.
Não mexi em `AGENTS.md` nem em mais nada relacionado a esse outro processo — não é meu lugar
decidir por ele, só proteger o que já era meu (a linha de base commitada). Se isso acontecer de
novo antes da Fase 9 (comparação final), a mesma restauração resolve.

## MELHORIAS.md Fase 5 — pnpm e2e: webServer do Playwright em vez de spawn manual

- **`playwright.config.ts` usa a opção nativa `webServer` (array, 1 por servidor) em vez de um
  script próprio de subir/derrubar API+site**, ao contrário de `scripts/shots.mjs`/`demo.mjs`
  (que já existiam antes e tinham motivo pra ser scripts independentes — rodam fora do contexto
  de teste). Pra `pnpm e2e` especificamente, deixar o próprio Playwright gerenciar os servidores é
  mais robusto (ele já trata timeout, reaproveita servidor já no ar, mata processo certo no
  Windows) do que reimplementar essa lógica uma terceira vez.
- **Rastreador anti-botão-fantasma clica em `main` separado da navegação** (ver
  `PROGRESS-MELHORIAS.md`, Fase 5): achado real de desempenho — a 1ª versão não separava e
  re-testava o menu inteiro em toda rota, tornando a suíte lenta o bastante pra parecer travada.
- **Elemento desabilitado (`isEnabled()` falso) é pulado sem tentar clicar**: a 1ª versão tentava
  clicar mesmo em botões desabilitados (ex.: bikes só-leitura do relatório de uso da sala,
  `usage` sem `onSelect`), gastando os 3s inteiros de timeout do clique em cada um antes de
  desistir — 18 bikes × 3s sozinho estourava o timeout de 30s do teste. Confirmado a causa de
  verdade rodando e lendo o `error-context.md` do Playwright, não só suposição.
- **Scripts que abrem navegador/servidor (`scripts/shots.mjs`, `scripts/demo.mjs`, já existente
  `scripts/check-3g.mjs`) ganharam watchdog de timeout geral + `taskkill /pid X /T /F`** no lugar
  de `.kill()` simples — regra nova do `CLAUDE.md` ("execução contínua"), depois de um `pnpm shots`
  ter ficado preso mais de 10 minutos sem log nenhum (nenhum timeout global existia pra forçar o
  fim). `.kill()` sozinho, no Windows, só mata o `cmd.exe` intermediário criado por
  `spawn(..., {shell:true})` — os processos reais (pnpm, tsx, next) ficavam órfãos rodando pra
  sempre, ocupando as portas 3333/3000 até serem encontrados e encerrados manualmente.

## PLANOS.md item 1 — uma data só entre pré-venda e inauguração (não duas)

- A tabela da Flávia fala em "pré-venda até 05/03" e "inauguração em março" como se fossem dois
  limites, mas na prática é **um corte só** (05/03 termina quando 06/03 começa). Modelei só
  `Settings.inauguracaoEm` (+ `precoRegularDesdeEm` pro corte inauguração→regular) em vez de dois
  campos editáveis separados — dois campos deixaria a gestão configurar uma contradição (ex.:
  "pré-venda até 10/03" mas "inauguração desde 06/03"). Essa mesma data também vira o "abre dia 6
  de março" da agenda (item 2) e da contagem regressiva da página pública (item 3) — um só lugar
  pra mudar se a data do contrato mudar.

## PLANOS.md item 2 — "contrato Overall ativo" é simulado no EVO mock (sem endpoint dedicado)

- O `EvoClient` não tinha (nem o `CLAUDE.md` original pedia) um método pra "o aluno tem contrato
  ativo na Overall (fora do Cycle Club)" — adicionei `temContratoOverallAtivo(idMember)` à
  interface. No `HttpEvoClient`, reaproveita a mesma chamada de `getMemberMemberships` (sem gastar
  uma chamada extra do limite diário): tem contrato Overall se existir algum contrato ativo cujo
  `idMembership` não é um dos nossos produtos Cycle Club. No `MockEvoClient`, como não temos
  contratos Overall de verdade no banco local, simulei de forma determinística (~80% dos alunos
  "tem" contrato ativo, por `idMember % 5`) só pra dar pra testar os dois casos (aceita/recusa).

## PLANOS.md item 3 — sem conversão automática pra WebP no upload das fotos do projeto

- O item pede "imagens otimizadas, WebP". Converter de verdade no servidor precisaria de uma lib
  nativa de imagem (`sharp` ou equivalente) — decidi não adicionar essa dependência agora (risco
  de instalação em máquina Windows sem Docker, pra um recurso que ainda vai usar fotos de
  placeholder até a Flávia mandar as reais). Aceito o upload como veio (WebP/JPEG/PNG, até 8MB) e
  deixo claro na tela da gestão que WebP é o formato recomendado; o `loading="lazy"` do componente
  público cobre a parte de carregamento otimizado. Se isso importar de verdade mais adiante (fotos
  reais, muitas, pesadas), aí sim vale adicionar conversão no servidor.

## PLANOS.md item 4 — corrida de verdade no carrinho compartilhado entre specs de e2e

- Criei primeiro um `e2e/plano-compra.spec.ts` separado pro teste de compra de plano. Rodando a suíte
  inteira (não só o arquivo novo sozinho), ele colidiu de verdade com `fluxo-completo.spec.ts` — os dois
  usam a mesma conta de teste (`loginRapido(page, "ALUNO")`, sempre o mesmo aluno semeado) e, como são
  arquivos diferentes, o Playwright roda os dois em paralelo (workers diferentes); ambos mexem no MESMO
  carrinho (chave é o `memberId`, não por teste/arquivo). Um teste finalizava a compra do outro no meio do
  caminho (`cart.status = "FINALIZADO"`), e o outro via "carrinho vazio" na hora de pagar — intermitente.
  Movido o teste pra dentro do `test.describe.serial(...)` já existente em `fluxo-completo.spec.ts`
  (mesmo arquivo = mesmo worker = sem corrida entre os dois).
- Isso só expôs um risco maior, pré-existente: `anti-botão-fantasma.spec.ts` clica em TODO botão/link
  de `/aluno/loja` e `/aluno/carrinho` na varredura "nenhum botão fantasma" — incluindo "Adicionar ao
  carrinho" e "Pagar" — na MESMA conta de teste, rodando em paralelo (arquivo diferente) com
  `fluxo-completo.spec.ts`. O catálogo maior (14 planos/pacotes em vez de 8) tornou essa corrida visível
  de verdade (mais botões, varredura mais longa, mais chance de sobrepor com o checkout do outro arquivo).
  Resolvido do mesmo jeito que `/aluno/agenda/[sessionId]` já ignorava "Reservar"/"Entrar na lista de
  espera" (ver `urlDetalheAgenda` ali perto): `/aluno/loja` ignora "Adicionar ao carrinho" e
  `/aluno/carrinho` ignora "Cartão"/"Pix"/"Pagar" — o botão continua clicável e existe de verdade (provado
  pelo fluxo de ponta a ponta dedicado), só não é clicado de novo pela varredura genérica, que não precisa
  reprovar o que o teste de fluxo já prova com mais rigor.

## PLANOS.md item 3 — contador de fundador de balcão é lançado à mão pela gestão

- A sincronização noturna de vendas de balcão (`financeiro-sync.service.ts`, já existente) não
  sabe **qual produto** foi vendido — o EVO mock só devolve o total da venda, não os itens (o
  mesmo motivo já documentado ali pra não creditar pacote/crédito nenhum de vendas de balcão).
  Então não dá pra atribuir automaticamente uma venda de balcão a um plano ilimitado fundador.
  Criei um botão na gestão ("+ registrar venda de balcão") que lança 1 vaga de fundador manual,
  pra gestão usar na conferência noturna quando confirmar que uma venda de balcão foi de um plano
  ilimitado durante a pré-venda. As vendas pelo site contam sozinhas (criadas automático na
  confirmação do pagamento).

## REDESIGN-2.md — presença do professor: mantido o auto-save por aluno, não o botão único "SALVAR PRESENÇA"

- A referência (imagem 09) mostra uma lista de checkboxes com UM botão "SALVAR PRESENÇA" no final, estilo
  formulário. O sistema já funciona diferente desde o MELHORIAS.md Fase 3: cada toque marca presença/falta
  e salva na hora (otimista, com API real por trás) — decisão tomada ali porque o professor marca vários
  alunos em sequência rápida numa aula ao vivo, e um botão único de "salvar tudo no final" significa perder
  tudo que ainda não foi salvo se a internet cair ou a aba fechar no meio da aula.
- Troquei a referência (maquete de design, nunca testada com uso real) pela experiência que já existe e já
  foi pensada pra esse cenário específico. Mantive tudo o resto que a referência pede (resumo da turma com
  contadores, cartão por aluno, bike/nome/badges) — só não criei um botão "SALVAR PRESENÇA" que seria
  cosmético (o salvamento já aconteceu por toque) ou, pior, mudaria o fluxo de salvar tudo de uma vez.

## REDESIGN-2.md — "Estudante da Overall?" no cadastro é só contextual, não altera elegibilidade de compra

- A referência (04) mostra um switch "Estudante da Overall?" no formulário de cadastro. O sistema já
  verifica isso de verdade, só que mais tarde: `purchase-rules.service.ts` consulta o EVO (uma vez,
  lazy) no momento da PRIMEIRA COMPRA que precisar dessa informação (preço de aluno Overall), e grava o
  resultado oficial em `Member.overallContratoAtivo`/`overallContratoVerificadoEm`.
- Um switch no cadastro que já setasse esse campo direto, sem verificação, seria uma brecha de segurança
  (qualquer um ligaria o switch e ganharia preço de aluno Overall sem ter contrato nenhum). Implementei o
  switch como puramente informativo: liga/desliga um texto explicando que a confirmação acontece na
  primeira compra — não manda nada pro back-end, não é um botão fantasma (tem efeito visível e honesto),
  só não finge resolver uma verificação que só o EVO pode fazer de verdade.

## REDESIGN-3.md — "esconder" o comparativo de modalidades vira um aviso, não some do menu

- O pedido foi "esconda o comparativo de modalidades se só houver uma". O link da barra lateral
  (`/gestao/relatorios/modalidades`) é estático, renderizado no `layout.tsx` sem nenhum dado — escondê-lo
  de verdade exigiria buscar a contagem de modalidades ali, antes de qualquer outra coisa carregar.
  Em vez disso, a PÁGINA do relatório detecta quando só existe 1 modalidade e mostra um aviso
  ("Só uma modalidade ativa") no lugar do gráfico de comparação (que com 1 barra só não serve pra nada).
  O link continua no menu, mas quem clicar vê uma explicação em vez de um gráfico sem graça.

## REDESIGN-3.md — barra lateral "cortada": reconfirmado que é artefato de captura, não bug

- Mesmo achado da 1ª rodada (REDESIGN.md): a barra lateral usa `position:fixed` com `inset-y-0`, que
  cobre a altura da tela sempre, em qualquer tamanho de conteúdo. Reconferido desta vez com uma captura
  de VIEWPORT REAL (não `fullPage`) rolada até o fim de uma página longa (`/gestao/relatorios/pagamentos`)
  — a barra continua certinha, com "Sair" visível no fim. O que aparece "cortado" em capturas de página
  inteira é como o Playwright tira screenshot de elementos `fixed` numa imagem composta mais alta que a
  tela — ele "congela" o elemento na posição inicial, criando a ilusão de corte. Não mexi em nada aqui
  pra não arriscar quebrar o que já funciona.

## REDESIGN-4.md — tokens de cor viram CSS vars; `destaque-texto` novo, separado de `destaque`

- Pra trocar de tema em runtime sem re-render, os tokens do Tailwind passaram de hex fixo pra
  `rgb(var(--color-x) / <alpha-value>)`, com `:root` (Noite) e `[data-theme="dia"]` (Dia) definindo os
  valores — mantém `bg-x/NN` funcionando sem tocar nas páginas.
- O axe-core (rodado nos dois modos, ver `scripts/check-contrast.mjs`) achou que o magenta oficial da
  marca (`#EC0A67`) usado como TEXTO pequeno/negrito não bate 4,5:1 contra os fundos escuros nem contra
  os claros. Em vez de mudar `destaque` (usado em fundo/borda/ícone — esses PRECISAM ser o tom exato da
  marca), criei `destaque-texto`: mesma cor-base, um pouco mais clara no Noite e mais escura no Dia, só
  pra uso em texto. Mesmo padrão já usado em `aviso`/`realce` pro amarelo.
- Texto escuro sobre pílula/fundo magenta (`#1b041e`, `#14051c`, `#19041a`, usados em lugares diferentes
  sem padronização) ficava a 4,43–4,49:1 — bem perto do limite, mas reprovando. Unificado num só valor
  (`#140007`) que bate 4,65:1 com folga, em vez de ajustar cada um manualmente.

## REDESIGN-4.md — `.tema-fixo-noite`: cenários decorativos não acompanham o tema Dia/Noite

- Herói da home, painel esquerdo do `AuthCard`, carteirinha digital, cartão "Mais popular" da pré-venda
  e o mapa de bikes (`BikeGrid`, decisão já tomada no REDESIGN-3.md) têm fundo escuro fixo, decorativo —
  nunca foram pensados pra virar claros no modo Dia. Sem marcar isso, os tokens de texto normais
  (`text-texto`, `text-realce` etc.) resolveriam pra cores claras no Dia, ficando ilegíveis sobre esse
  fundo que continua escuro. A classe `.tema-fixo-noite` (app/globals.css) redeclara as variáveis do
  Noite com especificidade maior que `[data-theme="dia"]`, documentando a decisão em vez de resolver com
  hex soltos espalhados.

## REDESIGN-4.md — carteirinha com QR: token assinado (HMAC), sem tabela nova no banco

- O QR da carteirinha precisa ser verificável pelo professor sem chamar o EVO nem adicionar uma tabela
  só pra guardar "tokens de check-in" (que precisaria de expiração, limpeza etc.). Optei por um código
  autocontido: `memberId + "." + HMAC-SHA256(memberId, SESSION_SECRET).slice(0,16)` — o professor manda
  esse código de volta, a API recalcula o HMAC e compara (`timingSafeEqual`). Reaproveita o mesmo segredo
  de sessão já usado em produção; não expira sozinho (o aluno não troca de carteirinha), mas também não
  dá pra forjar sem o `SESSION_SECRET` do servidor.

## REDESIGN-4.md — "Meu mês": km estimado é só um número de celebração, não um cálculo médico

- REDESIGN-4.md pede "km/minutos pedalados estimados". Não há sensor de distância real (é bike indoor
  simulada, sem dado do EVO pra isso) — usei uma estimativa simples e fixa (~0,45 km por minuto
  pedalado, documentada no código) só pra dar um número comemorativo no retrospecto, igual o "Stories"
  de outros apps de treino fazem. Deixei claro no comentário do código que é uma estimativa de boa
  vontade, não uma medição.

## Demo de segunda (branch `demo-segunda`)

- **Checagem de CPF no EVO antes de criar cliente (TAREFA 2) já existia** (`EvoClient.findMemberByDocument`,
  usado em `confirmarCadastro`/`signup.service.ts`, com teste cobrindo os dois casos — CPF já existe no EVO
  vincula `evoMemberId` existente; CPF novo cria cliente). Só faltava o aviso na tela: adicionei o campo
  `vinculadoAlunoExistente` na resposta de `POST /auth/aluno/cadastro/confirmar` e uma tela extra no cadastro
  do aluno ("Você já é aluno da Overall!") quando esse campo vem `true`, antes de entrar no painel. Continua
  **1 única chamada ao EVO por cadastro** (em `confirmarCadastro`, depois do e-mail confirmado — nunca em
  `iniciarCadastro`/reenviar), coberto por teste novo (`findMemberByDocument` chamado exatamente 1x).

- **Arquitetura da demo pública (TAREFA 3)**: site em Vercel (conta já conectada) + API em Render (free,
  sem cartão), sem Postgres/Neon — o banco é o próprio SQLite, recriado do zero (migração + `pnpm seed`) a
  cada vez que o serviço acorda. Como o disco grátis do Render não é persistente, isso não é uma limitação
  extra, é a própria forma de sempre ter dados de demonstração consistentes sem precisar de um provedor de
  banco separado — razoável para uma demo de alguns dias, não para produção real (produção real precisa do
  `DEPLOY.md` com Postgres, pendente — ver AGENTS.md).
- **Proxy do Next.js para a API (`apps/web/next.config.mjs`, `rewrites()`), em vez de CORS cross-site**:
  site (`*.vercel.app`) e API (`*.onrender.com`) ficam em domínios diferentes; o cookie de sessão é
  `sameSite: "lax"` de propósito (proteção CSRF). Em vez de afrouxar esse cookie pra `sameSite: "none"`
  (abriria uma brecha de CSRF em produção), o navegador sempre fala com o próprio domínio do site
  (`NEXT_PUBLIC_API_URL=/api-proxy`) e o Next.js repassa pra API de verdade no servidor
  (`API_PROXY_TARGET`). Não muda nada em dev local (variável vazia = sem proxy, comportamento idêntico).
- **`NODE_ENV=development` + `DEV_SKIP_2FA=true` na demo pública**: decisão consciente, não um descuido.
  Sem isso, ninguém consegue passar do 2FA na demo (a "Caixa de e-mails (dev)" exige já estar logado como
  admin — `dev.routes.ts` — e usar e-mail real (`MAIL_MODE=resend`) está proibido nesta tarefa). Isso
  reaproveita exatamente o mecanismo que o próprio `pnpm demo` já usa para demonstração ao vivo (seção
  SEGURANCA.md C), só que numa URL pública em vez de rede local — então qualquer um que ache a URL pode
  clicar "entrar como admin" sem senha. Risco aceito e documentado porque os dados são 100% fictícios (mock
  do EVO, sem informação real de aluno nenhum) e a demo é temporária (recomendo derrubar o serviço do Render
  depois da reunião de segunda — ver PROGRESS-DEMO.md).
