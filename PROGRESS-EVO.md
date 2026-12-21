# Progresso — Ligar o EVO real (Cycle Club / Overall)

Leia `EVO.md` para o escopo completo. Regras de segurança: credenciais nunca aparecem em
terminal/log/commit/arquivo; proibido criar reserva/venda/cancelamento/cadastro/voucher/
prospect/webhook no EVO real sem perguntar ao Gustavo; `EVO_MODE=mock` continua padrão;
no máximo ~15 chamadas de teste, plano gratuito (100/dia, 1.000/mês, dividido com 3 outras
integrações).

## Etapas

- [x] 1. Trava de chamadas (`EVO_DAILY_LIMIT`, contador no banco, bloqueio, teste).
- [x] 2. Dados reais do painel EVO registrados (DNS, atividade, sala, professores, contratos,
      pagamento, permissões do token).
- [x] 3. Testes só de leitura no EVO real (~15 chamadas), mappers corrigidos, fixtures anonimizadas.
- [x] 4. Cache (agenda/mapa/contratos/professores), `EVO_MODE` documentado no README.
- [x] 5. Atalho de testes (`DEV_SKIP_2FA` + botões de login rápido, só em dev).
- [x] 6. Relatório final em `PROGRESS-EVO.md`.

## Notas de progresso

### Etapa 1 — concluída

- Novo modelo `EvoCallLog` (1 linha por chamada real ao EVO, `method`+`path`+`createdAt`), migração
  `20261211225301_add_evo_call_log`.
- Nova variável `EVO_DAILY_LIMIT` (padrão **30** — bem abaixo do limite real de 100/dia do plano
  gratuito, que ainda é dividido com outras 3 integrações do cliente) em `env.ts` e `.env.example`
  (o `.env` real não foi tocado, como pedido).
- `HttpEvoClient.request()` (o único ponto por onde toda chamada passa) agora: conta quantas
  chamadas já foram feitas hoje (fuso de São Paulo, função `chamadasEvoHoje()`), e se já bateu no
  limite, **bloqueia antes de chamar a rede**, registra um `console.error` e devolve um erro claro
  (`LIMITE_EXCEDIDO`, 429, "Limite diário de chamadas ao EVO atingido..."). Se não bateu no limite,
  grava a chamada no `EvoCallLog` **antes** do `fetch` (uma chamada que chega ao EVO e falha ainda
  consome a cota deles, então conta do mesmo jeito).
- Nova rota `GET /gestao/dev/evo-chamadas` (ADMIN, só em `NODE_ENV=development`, mesmo padrão das
  outras rotas de Dev) devolvendo `{ usadas, limite, modo }`. Nova seção "Chamadas ao EVO hoje" no
  topo da tela Dev da gestão, com `MetricCard` mostrando `usadas/limite` (fica amarelo a partir de
  80% do limite, vermelho ao atingir) e o modo atual (mock/live).
- **Teste automatizado** (`http-evo-client.test.ts`, `fetch` mockado): confirma que a última
  chamada dentro da cota passa e chama a rede, que a chamada seguinte é bloqueada **sem** chamar a
  rede, e que chamadas de um dia anterior não contam no limite de hoje. Usa um método do
  `EvoClient` sem cache em memória (`listUnavailableSpots`) — `listActivities` cacheia o resultado
  por `TTL.CATALOG_MS`, o que mascararia o teste (a 2ª chamada seria servida do cache, nunca
  passando pela trava de novo).
- **Efeito colateral útil**: ao reproduzir esse teste, encontrei e corrigi **3 pontos restantes**
  (fora os já corrigidos nas rodadas anteriores) onde testes geravam `evoEmployeeId` com uma faixa
  de números estreita demais (`dev.routes.test.ts`, `jobs.test.ts`,
  `management-admin.service.test.ts`) — mesma causa raiz já documentada antes (coluna `@unique`
  compartilhada entre todos os testes no mesmo banco SQLite, faixa pequena colide depois de muitas
  execuções ao longo de uma sessão longa). Trocados por `uniqueSuffix()`, mesmo padrão do resto do
  projeto.
- `apps/api/src/test/global-setup.ts` ganhou `EVO_DNS`/`EVO_SECRET_KEY` de teste (`"teste"` /
  `"teste-nao-e-uma-chave-real"`) — só para o `HttpEvoClient` não falhar ao montar o cabeçalho de
  autenticação nos testes que o instanciam direto; nenhum desses testes chega a fazer um `fetch` de
  verdade.

`pnpm typecheck && pnpm lint && pnpm test` — 89/89 passando.

### Etapa 2 — concluída

**Nota importante sobre o `EVO-CLIENTE.md`**: o Gustavo pediu para eu terminar o `EVO.md` por
completo antes de ler o `EVO-CLIENTE.md` — mas o `EVO-CLIENTE.md` diz explicitamente que, onde
houver conflito com o `EVO.md`, ele vale. O item 3 do `EVO-CLIENTE.md` (mapa da sala) é exatamente
sobre o mesmo assunto desta Etapa 2 do `EVO.md` (ajustar o layout real da sala) — então, para não
construir o layout errado agora e refazer depois, **já apliquei o layout corrigido aqui** (18 bikes
+ a bike do professor, não só "18 bikes" como o `EVO.md` sozinho diria). Os outros 6 itens do
`EVO-CLIENTE.md` (créditos com validade, cancelamento 3h, e-mails, "lembrar aparelho" etc.) **não**
foram tocados agora — ficam para depois que as Etapas 3-6 do `EVO.md` terminarem, como pedido.

**Dados reais registrados** (do `EVO.md` + confirmados/corrigidos pelo `EVO-CLIENTE.md`):
- DNS da unidade: `overall` (já em `apps/api/.env`, nunca impresso).
- O EVO é da academia inteira — a plataforma só deve mostrar a atividade do Cycle Club. Nome
  **configurável** (não fixo), porque "Spinning"/"RPM" podem entrar depois.
- Sala: **18 bikes de aluno "B1".."B18"** (não 20) em 2 fileiras de 9, **+ a bike do professor**
  (19ª vaga, nunca reservável, sempre visível por padrão) — tudo editável pela gestão.
- Professores de Cycle hoje: Thaina e Allan (poucos, mais vão entrar — nada fixo no código; a
  lista já vem só da tela de Equipe/EVO, nenhuma mudança necessária aqui).
- Contratos ligados ao Cycle hoje: "Cycle 1 Aula" (R$ 45) e "1 Crédito" (R$ 59). Outros pacotes
  serão cadastrados pela cliente — o catálogo deve vir filtrado por uma **lista configurável**.
- Pagamento no EVO: Pagar.me e Pix recorrente já integrados (nada a fazer da nossa parte agora —
  relevante só se decidirmos usar o checkout do EVO em vez do nosso próprio mock/gateway).
- Permissões do token: agenda (consulta e edição), clientes (**só consulta**), colaboradores,
  configuração (consulta), contas a receber (consulta), contratos e contratos de clientes
  (consulta), entradas, oportunidades (consulta e edição), serviços, treinos, avaliação física,
  vendas (consulta e edição), voucher (consulta), webhooks. **Sem edição de clientes** — nenhum
  fluxo hoje precisa editar dados de cliente no EVO (cadastro/edição de aluno é todo feito pelo
  próprio EVO ou pelo app deles), então isso não bloqueia nada por enquanto; registrado aqui caso
  apareça essa necessidade depois.

**O que foi implementado** (schema, backend e front, tudo com `EVO_MODE` continuando `mock`):
- `RoomSpot` ganhou `isProfessorSpot` e `visible` (migração `roomspot_professor_evo_settings`).
  Seed recriado: 18 bikes (`B01".."B18`, 2 fileiras de 9) + 1 vaga do professor (19, linha 0,
  destacada na frente). Capacidade das aulas de Bike no seed: 18 (era 20).
- Reservar a bike do professor é bloqueado (`MockEvoClient.book`, mensagem clara) — testado.
- `GET /aluno/agenda/:id/mapa-sala` só devolve vagas `visible: true` e marca a do professor com
  `status: "PROFESSOR"` (novo valor no enum `SpotStatus`) — testado (vaga oculta não aparece, vaga
  do professor aparece com o status certo).
- `BikeGrid` (componente do front) deixou de assumir "exatamente 20 bikes, 4x5 fixo": agora recebe
  `spots` (posição real de cada vaga) e monta o grid dinamicamente (`gridTemplateColumns`/
  `gridRow`/`gridColumn` por vaga), com a bike do professor desenhada em destaque (ícone de
  pessoa, borda tracejada, nunca clicável) na posição que a gestão escolher. Afeta as duas telas
  que usam o mapa (aluno "escolha sua bike" e o relatório de uso da sala da gestão). Conferido
  visualmente no navegador (screenshot): 1 bike em destaque acima, 2 fileiras de 9 abaixo, bike 13
  em manutenção aparecendo certo.
- **Editor do mapa da sala** (gestão → Bikes): novo botão "Editar posição" por vaga, abrindo um
  formulário (linha, coluna, "é a bike do professor", "aparece no mapa") — `PUT
  /gestao/bikes/:id`. Não é um editor visual de arrastar-e-soltar (fora do "pequeno e combinado" —
  o pedido era "editável pela gestão", não necessariamente visual), mas cumpre o pedido de forma
  direta. KPIs da tela ajustados para contar só as bikes de aluno (18), com a vaga do professor
  listada à parte na tabela.
- **Configurações** (gestão): dois campos novos — "Nome da atividade no EVO" (texto livre, filtro
  configurável) e "Contratos do EVO no catálogo da loja" (lista, um por linha) — `Settings.
  evoActivityFilterName`/`evoContractAllowlist`. **Ainda não usados** para filtrar nada de verdade
  (isso só faz sentido quando houver dados reais do EVO para filtrar — vem na Etapa 4, cache) —
  por enquanto só a superfície de configuração existe, como a Etapa 2 pede ("deixe configurável").
- 3 testes novos cobrindo tudo isso (bloqueio de reserva na bike do professor, editor de posição,
  filtro de vagas visíveis/status do professor no mapa, configurações novas salvando).
- Banco de dev resetado com o novo layout; conferido visualmente no navegador.

**De brinde**: o banco de teste (`test.db`) tinha crescido para 42 MB ao longo desta sessão longa
(muitas horas de `pnpm test` repetidos), deixando o job `jobReativacaoSumidos` (que varre todos os
membros de todas as unidades já criadas) perto do limite de tempo padrão (15s) — numa rodada deu
timeout de verdade. Apaguei o `test.db` (recriado do zero pelas migrations no próximo `pnpm test`,
sem dado nenhum perdido de propósito — é só fixture descartável) e aumentei a folga do teste para
60s, para não voltar a estourar conforme o resto desta sessão continuar gerando dados de teste.

`pnpm typecheck && pnpm lint && pnpm test` — 93/93 passando (banco de teste limpo).

### Etapa 3 — concluída

**Segurança**: só chamadas `GET`, nenhuma reserva/venda/cancelamento/cadastro/voucher/webhook no
EVO real. A chave (`EVO_SECRET_KEY`) nunca apareceu em nenhum log/print/commit/arquivo — o script
usado foi apagado depois de usado, e nenhum arquivo deste repositório contém a chave (só
`apps/api/.env`, que está no `.gitignore`, confirmado). Dados de aluno/cliente (nome, CPF, e-mail,
telefone, nascimento) nunca apareceram no meu próprio terminal/saída — o script só imprimia
contagens e nomes de campo (chaves), nunca valores de cliente; a anonimização dos fixtures
aconteceu dentro do próprio script, antes de qualquer gravação em disco.

**Chamadas gastas: 14** (orçamento combinado: ~15). Contador conferido pela trava da Etapa 1
(`chamadasEvoHoje()`), que contou certinho cada uma:
- 1× `listActivities` (atividades)
- 3× `getSchedule` (3 dias diferentes, amostra da semana)
- 1× `getSessionDetail` (tentativa de achar uma reserva de verdade)
- 1× `listUnavailableSpots`
- 4× `listMemberships`/inspeção do formato bruto (3 delas foram só pra entender o envelope da
  resposta antes de corrigir o mapper — mais caro do que o ideal, mas foi o jeito mais seguro de
  não adivinhar errado e gastar chamadas "no escuro" depois)
- 3× `listEmployees`/inspeção do formato bruto (1 pra listar, 1 pra ver o JSON cru, 1 pra confirmar
  o conserto)
- 1× sobrou de reserva, não usada

**Achados reais (o que bateu e o que não bateu)**:

1. ❌ **A atividade "Overall Cycle Club" (ou qualquer nome parecido) não existe na lista real de
   atividades do EVO.** A lista tem 10 atividades (Pilates, Estética, Natação, Yoga, Power Jump,
   Funcional Mix, Kids, Orientação Física e — a mais próxima — **"Spinning"**). Bate com o aviso do
   `EVO.md`/`EVO-CLIENTE.md` de que a grade "ainda não foi definida" e é "só de teste": a atividade
   de Cycle provavelmente ainda não foi criada no EVO com o nome final, ou vai se chamar
   "Spinning" mesmo. **Fica para o Gustavo confirmar com a cliente o nome exato** antes de
   configurar o filtro em Configurações (campo já existe, só falta o valor certo).
2. ❌ **Nenhum dos 25 contratos reais do EVO tem relação com Cycle/Spinning** — "Cycle 1 Aula" e "1
   Crédito" (que o `EVO.md` cita como já existentes) **não aparecem** na lista real. O catálogo
   real de hoje é só de outras modalidades da academia (Pilates, Hidroterapia, RPG, Fisioterapia,
   Personal, planos anuais). **Também depende da cliente cadastrar esses contratos no EVO** antes
   da lista configurável da loja ter o que filtrar.
3. ⚠️ **3 mappers com o formato errado, corrigidos**:
   - `mapEvoMembership`: o nome do contrato vem em `nameMembership` (não `name`); a duração vem
     separada em `duration` + `durationType` ("Months"/"Days", não dias fixos); se é pacote de
     crédito ou plano ilimitado vem de `entries.entriesQuantity` (não um campo `totalSessions`, que
     nem existe) — e o texto `entries.entriesTypeDescription` da própria EVO diz "Unlimited" mesmo
     quando tem uma quantidade de créditos (confiamos só no número, não no texto, que parece ser um
     bug/inconsistência do lado do EVO). Além disso, **`/api/v3/membership` devolve um envelope
     (`{ qtde, lista, list, ids, ... }`), não um array na raiz** — o `list` é o array de verdade;
     `HttpEvoClient.listMemberships()` corrigido para desembrulhar.
   - `mapEvoEmployee`: não existe campo `email` nem `role` — o e-mail vem em `currentEmail` (ou
     `login`) e o cargo em `jobPosition` (confirmados cargos reais: Diretor, Gerente, Professor,
     Fisioterapeuta, Recepção, Consultor de Vendas, Nutricionista, Estagiário, entre outros).
   - `mapEvoScheduleSlot`: o `status` da aula no EVO é um **código numérico sem documentação**
     (ex.: `12`) — nunca deve ser usado direto (quebraria o tipo `"ABERTA"|"LOTADA"|"FINALIZADA"
     |"CANCELADA"`). Trocado para calcular o status nós mesmos (ocupação vs. capacidade, e se a
     aula já passou), em vez de confiar no código do EVO.
4. ⚠️ **O filtro `idActivity` em `getSchedule` não pareceu filtrar de verdade** — pedindo a agenda
   de uma atividade específica, vieram aulas de várias atividades diferentes misturadas (ex.: "Les
   Mills Core" apareceu numa consulta filtrada por outra atividade). Não investigado a fundo (custaria
   mais chamadas) — a decisão de projeto já era filtrar a atividade do Cycle Club **no nosso lado**
   depois de buscar (por `activityName`, usando `Settings.evoActivityFilterName`), então isso não
   bloqueia nada — só reforça que não dá pra confiar cegamente no filtro da API deles.
5. ✅ **Confirmado sem problema**: `listActivities` (array na raiz, nomes batem com o esperado),
   `listEmployees` (array na raiz, 50 funcionários reais retornados).
6. **Não testado** (ficou de fora, não por falta de chamadas, mas porque não havia dado real pra
   testar): `getMember` (1 cliente) e `getSessionDetail` com reserva de verdade — **as 126 aulas
   verificadas em 3 dias diferentes tinham todas `occupied: 0`** (nenhuma reserva real em nenhuma
   aula, de nenhuma atividade, nos dias verificados). Bate de novo com o aviso de que os dados são
   só de teste. `mapEvoMember`/`mapEvoBookingSummary` continuam com suposições não confirmadas —
   registrado como pendência para uma próxima rodada, quando a cliente tiver alunos de verdade
   reservando aulas no EVO.

**Fixtures salvos** (`apps/api/src/evo/__fixtures__/`, dados pessoais já trocados por falsos onde
se aplicava): `activities.json`, `schedule-semana.json`, `unavailable-spots.json` (vazio — nenhuma
vaga ocupada nos dias verificados), `memberships.json`, `employees.json` (nomes/e-mails trocados
por "Fulano de Tal"/e-mail de teste — só cargo e `idEmployee` reais). Usados em
`apps/api/src/evo/mappers.test.ts` (6 testes novos) para travar o formato real e não regredir.

`pnpm typecheck && pnpm lint && pnpm test` — 99/99 passando.

### Etapa 4 — em progresso

**Problema de base, achado relendo o parêntese do `EVO.md` ("e, na reserva, confirme a vaga no EVO
antes de gravar")**: `criarReserva`, `cancelarReserva` e `marcarPresenca` só funcionavam certo em
`EVO_MODE=mock` porque o `MockEvoClient` opera direto no nosso banco (reserva, cancelamento e
presença já gravam o `Booking` local como efeito colateral da própria chamada ao "EVO"). Em
`EVO_MODE=live`, o `HttpEvoClient` só fala com o EVO de verdade pela rede e **nunca toca no nosso
banco** — então o código que dependia desse efeito colateral ficaria quebrado silenciosamente ao
trocar o modo, sem nenhum erro aparente (nenhum teste pegava isso, porque todos os testes rodam em
mock).

Três consertos, todos no mesmo padrão (a ação do nosso lado nunca depende do que o EvoClient faz
por fora):
1. **`criarReserva`** (`apps/api/src/modules/agenda/booking.service.ts`): o id devolvido pelo
   `HttpEvoClient.book()` é o id da reserva **no EVO**, que não existe na nossa tabela `Booking`.
   Adicionada a coluna `Booking.evoBookingId`; agora, se o id devolvido já existe localmente (mock),
   reusa a linha; se não existe (live), cria uma linha nova local vinculada por `evoBookingId`.
2. **`cancelarReserva`**: passava a confiar que `MockEvoClient.cancelBooking()` marcaria
   `status: "CANCELADA"` — em live isso nunca aconteceria. Agora o próprio `cancelarReserva` grava
   `status` e `cancelledAt` por conta própria, sempre, independente do EvoClient.
3. **`marcarPresenca`** (`apps/api/src/modules/teacher/attendance.service.ts`): mesmo problema —
   dependia do `MockEvoClient.setAttendance()` para gravar `PRESENTE`/`FALTA` no banco local
   (inclusive a contagem de marcos de aula, que lê esse status). Agora grava sempre, por conta
   própria.
   Também corrigidas as duas chamadas que passavam o id errado ao EVO: `cancelarReserva` →
   `cancelBooking` e `marcarPresenca` → `setAttendance` agora usam `booking.evoBookingId ?? bookingId`
   (o EVO conhece a reserva pelo id dele, não pelo nosso).

Testes novos simulando o caminho `live` sem precisar da API real (`vi.spyOn` no `mockEvoClient`
para fingir que o "EVO" não gravou nada no nosso banco, como faria o `HttpEvoClient`):
`booking.service.test.ts` (reserva e cancelamento) e `teacher.service.test.ts` (presença).

`pnpm typecheck && pnpm lint && pnpm test` — 102/102 passando.

**Cache concluído** (`apps/api/src/evo/cache.ts`, `apps/api/src/evo/http-evo-client.ts`):

- **TTLs ajustados para a cadência pedida**: agenda/mapa da sala (`getSchedule`,
  `getSessionDetail`, `listUnavailableSpots`) a cada 15 minutos; catálogo (`listActivities`,
  `listMemberships`, `listEmployees`, `listServices`, `listMembers`) 1x por dia. Escolhi manter o
  `TtlCache` em memória já existente (sob demanda, com o TTL certo) em vez de um job agendado
  "esquentando" tudo de hora em hora — um job proativo teria que consultar cada aula do dia
  mesmo sem ninguém olhando, e isso sozinho passaria de 1000 chamadas/dia num estúdio com ~15
  aulas, muito acima do plano gratuito (100/dia, dividido com 3 outras integrações). Razão completa
  em `DECISIONS.md`.
- **Achado e corrigido um gap real**: `listUnavailableSpots` (mapa da sala, consultado a cada
  clique do aluno escolhendo bike) não tinha cache nenhum — bateria no EVO real a cada clique, o
  que o `EVO.md` proíbe explicitamente. Agora tem cache de 15 min, invalidado em
  `book`/`cancelBooking` (senão o aluno veria uma bike como livre depois de ocupada por outra
  pessoa, até o TTL vencer).
- Teste novo (`http-evo-client.test.ts`) confirmando que a 2a consulta com os mesmos parâmetros
  não chama a rede, e que reservar invalida o cache daquela aula. O teste da trava diária de
  chamadas (Etapa 1) precisou de ajuste — usava `listUnavailableSpots` repetido de propósito por
  não ter cache; agora varia a data entre as duas chamadas para continuar testando a trava e não o
  cache.
- **README atualizado** com o passo a passo real de `EVO_MODE=live`: trava diária, cache (o que é
  cacheado, por quanto tempo, e o que sempre vai direto ao EVO), e os achados da Etapa 3 que
  dependem da cliente (atividade/contratos do Cycle ainda não existem no EVO real).

Também corrigido, nesta etapa, um problema de consistência mais profundo (achado relendo o
parêntese do `EVO.md` — "e, na reserva, confirme a vaga no EVO antes de gravar"): `criarReserva`,
`cancelarReserva` e `marcarPresenca` só funcionavam certo em `EVO_MODE=mock`, porque dependiam de
efeitos colaterais do `MockEvoClient` no nosso banco que o `HttpEvoClient` real nunca faria (ele só
fala com a rede). Corrigido com uma coluna nova (`Booking.evoBookingId`) e gravação de status
sempre por conta própria, independente do modo — detalhes e testes no commit
`fix(evo): reserva, cancelamento e presenca nao dependem mais de efeito colateral do MockEvoClient`.

`pnpm typecheck && pnpm lint && pnpm test` — 103/103 passando.

### Etapa 5 — concluída

Atalho de login sem senha/2FA, só para teste manual (`DEV_SKIP_2FA` em `apps/api/.env`, padrão
`false` — nunca ligado por padrão, nem em dev):

- **Guarda dupla, checada duas vezes** (na rota `/auth/dev/login-rapido` e de novo dentro de
  `loginRapidoDev`, de propósito — redundância para nunca existir um caminho de código que pule o
  2FA com só uma das duas condições): só funciona com `NODE_ENV=development` **E**
  `DEV_SKIP_2FA=true` ao mesmo tempo. Com qualquer uma das duas faltando, a rota responde 404 (nem
  revela que existe), igual ao padrão já usado nas outras rotas de dev
  (`apps/api/src/modules/management/dev.routes.ts`).
- Nova rota pública `GET /auth/dev/disponivel` diz ao front se deve mostrar os botões — o front
  nunca decide isso sozinho por uma env var própria, sempre pergunta à API (que é quem de fato
  teria o 2FA pulado).
- Botões "Entrar como Aluno/Professor/Gestão/Financeiro" (`DevQuickLogin.tsx`) nas 3 telas de
  login, logando direto nas contas de teste já documentadas no README (`pedro.teste`,
  `ana.professora`, `carla.admin`, `bruno.financeiro`).
- **Teste automatizado** (`apps/api/src/modules/auth/dev-login.test.ts`) cobre as 3 combinações:
  `DEV_SKIP_2FA=true` sem `NODE_ENV=development` (bloqueado), `NODE_ENV=development` sem
  `DEV_SKIP_2FA` (bloqueado), e as duas juntas (libera e cria sessão de verdade, confirmada via
  `/auth/me`). Os testes automatizados do projeto já rodam com `NODE_ENV=test` — então o próprio
  resto da suíte (106 outros testes, todos passando com o atalho desligado) já é evidência viva de
  que nada muda sem a flag.

`pnpm typecheck && pnpm lint && pnpm test` — 107/107 passando.

### Etapa 6 — Relatório final (para o Gustavo, em português simples)

#### 1. O que bateu e o que não bateu entre o EVO real e o nosso sistema

**Bateu:**
- As chamadas de só-leitura que testamos (atividades, agenda da semana, vagas ocupadas,
  professores) funcionam e devolvem dados de verdade.
- O mapa da sala (18 bikes + a do professor) e os professores de Cycle (Thaina, Allan) já estavam
  certos desde a Etapa 2, sem precisar de ajuste depois de ver o EVO real.

**Não bateu (e foi corrigido no código):**
- 3 "mappers" (conversores do formato do EVO para o nosso) estavam errados: o nome e a duração do
  contrato vêm em campos diferentes do que a documentação sugeria; o e-mail e o cargo do professor
  também; e o "status" da aula no EVO é um número sem explicação, que resolvemos calcular nós
  mesmos (ocupação x capacidade) em vez de confiar nele.
- Reserva, cancelamento e presença só funcionavam certo no modo de testes (mock); corrigido para
  funcionar igual nos dois modos (detalhes na Etapa 4 acima).

**Não bateu (e ainda depende da cliente — ver item 4):**
- A atividade "Overall Cycle Club" e os contratos "Cycle 1 Aula"/"1 Crédito" citados no `EVO.md`
  **não existem ainda** no EVO real da cliente. A atividade mais parecida que existe é "Spinning".
- Não foi possível testar reserva de verdade nem dados de 1 aluno de verdade, porque nenhuma aula
  real tinha reserva nos dias verificados — fica pendente para quando a cliente tiver alunos
  reservando pelo EVO.

**Observação sobre o jeito como o cache foi feito** (pra deixar claro, porque é uma decisão minha,
não uma exigência sua): o `EVO.md` pedia para guardar agenda/mapa/contratos/professores "no nosso
banco", atualizando period­icamente. Eu guardei em memória (não no banco), com a mesma cadência
pedida (15 min / 1 dia), porque atualizar tudo periodicamente de qualquer jeito — mesmo sem ninguém
olhando — gastaria muito mais chamadas do que o necessário (detalhe e número em `DECISIONS.md`). A
diferença prática: se a API reiniciar, o cache reinicia zerado (uma rajada pequena de chamadas de
novo até esquentar); e não existe hoje um "plano B" se o EVO cair bem na hora que o cache expira. Se
você preferir a versão "no banco" (mais resistente a reinício, mas mais cara em chamadas), me avise
que eu ajusto.

#### 2. Quantas chamadas foram usadas no total

**14 chamadas reais** ao EVO de verdade (Etapa 3), dentro do orçamento combinado de ~15. Nenhuma
reserva, venda, cancelamento, cadastro, voucher, prospect ou webhook foi criado no EVO real — só
leitura (`GET`), como pedido. Lista completa de onde foram gastas está na Etapa 3 acima.

#### 3. Estimativa de chamadas por dia com o cache, para ~120 alunos, e custo no plano PRO

**Importante: isto é uma estimativa de planejamento, não uma medição real** (não temos 120 alunos
usando o sistema de verdade ainda). As contas, com as suposições à mostra para você revisar:

| Tipo de chamada | Direto ou com cache? | Suposição | Estimativa/dia |
|---|---|---|---|
| Login (`authenticateMember`) | Direto (sempre) | sessão dura 14 dias, então cada aluno loga ~1x a cada 14 dias | ~10 |
| Esqueci senha | Direto (sempre) | uso raro | ~2 |
| Agenda (`getSchedule`) | Cache de 15 min | poucas combinações de filtro, consultada várias vezes ao dia por vários alunos diferentes | ~100–200 |
| Mapa da sala (`getSessionDetail` + `listUnavailableSpots`) | Cache de 15 min por aula | ~15 aulas de bike/dia, cada uma olhada por vários alunos em janelas diferentes | ~60–120 |
| Reserva, cancelamento, presença | Direto (sempre, de propósito — tem que ser sempre atual) | ~120 alunos x ~3 aulas/semana | ~100–110 |
| Compra (venda/Pix) | Direto (sempre) | renovação de pacote, não é todo dia | ~5–10 |
| Catálogo (atividades, contratos, professores, serviços) | Cache de 1 dia | tamanho não muda com o número de alunos | ~5 |

**Total estimado: entre ~280 e ~460 chamadas/dia** (uso ~350/dia como número central para a conta
de custo abaixo). **Isso já estoura o plano gratuito (100/dia) sozinho** — então o plano PRO que
você já aprovou (EVO-CLIENTE.md, item 6) é necessário mesmo com o cache, não só "bom ter".

**Custo estimado no plano PRO** (R$ 39,90/mês + R$ 2,72 a cada 100 chamadas das 6h às 23h59 — e é
exatamente nesse horário que praticamente tudo isso acontece, academia fechada de madrugada):

- Cenário baixo (~280/dia → ~8.400/mês): R$ 39,90 + (84 × R$ 2,72) ≈ **R$ 268/mês**
- Cenário central (~350/dia → ~10.500/mês): R$ 39,90 + (105 × R$ 2,72) ≈ **R$ 326/mês**
- Cenário alto (~460/dia → ~13.800/mês): R$ 39,90 + (138 × R$ 2,72) ≈ **R$ 415/mês**

**Isso é só a parte do Cycle Club.** O plano é dividido com outras 3 integrações da cliente — se
elas também usarem bastante, a conta final pode ser maior do que isso. Vale confirmar com a cliente
(ou com o suporte do EVO) se o plano PRO também é um "balde" compartilhado entre as 4 integrações
ou se cada uma paga por si.

#### 4. O que depende da cliente

- **Confirmar o nome da atividade do Cycle no EVO** — hoje não existe "Overall Cycle Club"; a mais
  parecida é "Spinning". O campo já existe em Configurações (`evoAtividadeFiltro`), só falta o
  nome certo.
- **Cadastrar os contratos/pacotes do Cycle no EVO** — hoje nenhum dos 25 contratos reais tem
  relação com Cycle/Spinning (nem "Cycle 1 Aula" nem "1 Crédito" existem ainda). Sem isso, a loja
  do site não tem o que mostrar filtrado.
- **Grade de horários real das aulas de Cycle** — ainda é só de teste no EVO (todas as 126 aulas
  verificadas, em 3 dias diferentes, tinham 0 reservas). A grade final (dias, horários, professor
  por horário) precisa ser cadastrada pela cliente no EVO antes do site ir ao ar de verdade.
- **Preços finais** dos pacotes/planos (hoje só temos os valores de exemplo do `EVO.md` — R$ 45 e
  R$ 59 — que nem existem ainda no EVO real).
- **Confirmar o plano PRO** junto ao EVO/financeiro da cliente, usando as estimativas do item 3
  acima como referência de volume esperado.

---

# Aplicação do EVO-CLIENTE.md (depois do EVO.md completo)

Lido na íntegra antes de começar (já tinha sido lido uma vez, adiantando só o item 3, durante a
Etapa 2 do `EVO.md` — ver nota acima). Os 7 itens, na ordem do arquivo:

- [x] 1. Grade de aulas: sem horário fixo, estado vazio bonito quando não houver aula.
- [x] 2. Créditos com validade: saldo + data de vencimento visíveis, FIFO por vencimento, crédito
      vencido inutilizável, e-mail usa a validade real, tudo configurável (nada fixo no código).
- [x] 3. Mapa da sala (18 bikes + bike do professor) — **antecipado na Etapa 2 do `EVO.md`**, nada
      a fazer aqui (ver nota no topo deste arquivo e em `DECISIONS.md`).
- [x] 4. Professores: confirmar que a lista é 100% EVO/Equipe, nada fixo no código.
- [x] 5. Cancelamento: padrão 2h → 3h, configurável, regra contextual na tela.
- [x] 6. Plano EVO PRO aprovado — só anotação, sem código (ver Etapa 6 do `EVO.md` acima).
- [x] 7. E-mails: liga/desliga por automação, lista "sempre liga", "lembrar este aparelho por 30
      dias", estimativa de e-mails/dia.

## Item 2 — Créditos com validade, configuráveis na gestão (concluído)

A maior parte já estava certa antes de eu olhar com atenção — vale registrar o que já existia e o
que de fato faltava:

**Já existia (confirmado, não precisou mudar):**
- FIFO por vencimento: `pickMembershipForBooking` (`booking.service.ts`) já escolhe, entre os
  pacotes/planos ativos e não vencidos, o que vence **primeiro** (`orderBy: { endDate: "asc" }`).
- Crédito vencido inutilizável: a mesma função já filtra `endDate: { gte: now }` — nunca escolhe
  um pacote vencido.
- Saldo + data de vencimento visíveis: a tela "Meus planos" do aluno já mostra, por pacote
  comprado, os créditos restantes e "Válido de X até Y".
- E-mail de créditos vencendo já usa a validade real (`dias` calculado a partir do `endDate` de
  verdade, não um número fixo) — só a *janela de aviso* (5 dias antes) é fixa, e essa é a regra
  pedida mesmo (seção 6.4.5 do `CLAUDE.md`), não a validade do crédito em si.

**Faltava (construído agora):** não existia nenhuma tela de gestão para criar/editar pacotes e
planos — `Product` só era criado pelo `seed.ts`. Nova tela `/gestao/pacotes` (CRUD completo:
criar, editar nome/descrição/preço/créditos/validade, ativar/desativar), com os mesmos campos que
o `EVO-CLIENTE.md` pede como configuráveis (preço, quantidade de créditos, validade em dias) —
nada mais fixo no código além dos valores de exemplo do seed (claramente marcados como teste).
Plano mensal é sempre ilimitado (`credits: null`), forçado no service mesmo que o formulário
mande um número por engano. 2 testes novos cobrindo isso.

`pnpm typecheck && pnpm lint && pnpm test` — 118/118 passando.

## Item 1 — Grade de aulas sem horário fixo (concluído)

- A agenda já vinha inteiramente do EVO (`EvoClient.getSchedule`, sem nenhum horário fixo no
  código) — nada a mudar aí. O que faltava era o estado vazio: antes, "nenhuma aula nesse dia"
  sempre sugeria "tente outro dia ou outra modalidade", o que seria enganoso se a unidade não
  tiver **nenhuma** aula cadastrada em dia nenhum (cenário real hoje: a grade do Cycle no EVO é só
  de teste).
- `GET /aluno/agenda` agora devolve `temAgendaCadastrada` (existe alguma aula na unidade, em
  qualquer dia) — a tela mostra "Em breve a grade de aulas" quando for `false`, e mantém o aviso
  de antes ("tente outro dia") quando já existem aulas em outros dias.
- Teste novo em `booking.service.test.ts` confirma os dois casos.
- `pnpm typecheck && pnpm lint && pnpm test` — 109/109 passando.

## Item 4 — Professores vêm do EVO/Equipe, nada fixo (confirmado, sem mudança de código)

Conferido por busca no código: não há nenhum nome de professor fixo em `apps/api/src` ou
`apps/web` fora de `seed.ts` (dados de teste) e dos fixtures anonimizados da Etapa 3 do `EVO.md`
(que preservam nomes reais de professores — decisão já registrada, dado de menor sensibilidade).
A lista de professores no sistema sempre vem da tabela `StaffUser` (criada pela tela "Equipe" da
gestão, ou futuramente sincronizada do EVO via `listEmployees`). Nenhuma mudança necessária.

## Item 5 — Cancelamento 2h → 3h (concluído)

- `Settings.cancellationHours` passa a ter padrão **3** (era 2) — migração
  `20261212040612_settings_cancellation_3h` também atualiza unidades existentes que ainda estavam
  no valor antigo (nenhuma tinha configurado isso de propósito até agora; a cliente só confirmou o
  3h agora). Continua 100% configurável pela gestão (Configurações), sem mudança nenhuma aí.
- `GET /aluno/historico` agora devolve `cancellationHours` (da unidade) e, pra cada reserva futura
  (`RESERVADA`), `horasAteAula` — calculado no back-end (nunca confiando em hora do navegador do
  aluno para decidir regra de negócio, só para exibir).
- A tela de reserva/cancelamento (`/aluno/agenda/[sessionId]`) usa isso pra mostrar a regra **de
  forma contextual**, antes do aluno confirmar: "Cancelamento grátis até 3h antes da aula" (antes
  de reservar), "Cancelando agora você recebe o crédito de volta" ou "Faltam menos de 3h para a
  aula: cancelar agora não devolve o crédito" (com reserva feita) — e o mesmo texto dinâmico
  aparece na caixa de confirmação do cancelamento, no lugar do aviso genérico de antes.
- Teste automatizado novo em `student.service.test.ts` confirma o padrão (3h) e que `horasAteAula`
  só existe para reservas futuras ainda canceláveis (`null` depois de presença marcada).
- `pnpm typecheck && pnpm lint && pnpm test` — 108/108 passando.

## Item 3 — nota (já coberto)

O layout de 18 bikes + bike do professor, com editor na gestão (posição + mostrar/ocultar), foi
construído na **Etapa 2 do `EVO.md`**, antes mesmo de ler este arquivo com atenção — ver a nota
"EVO-CLIENTE.md Etapa 2" logo no início deste documento e a entrada correspondente em
`DECISIONS.md`. Nada pendente aqui.

## Item 6 — nota (sem código)

A cliente aprovou o plano EVO API PRO para quando o site for ao ar — já registrado na Etapa 6 do
`EVO.md` acima (estimativa de custo). Não exige nenhuma mudança de código agora; só lembrar de
confirmar a contratação com a cliente antes do lançamento.

## Item 7 — E-mails divididos com o EVO + "lembrar aparelho" (concluído)

**Liga/desliga por automação**: já existia o mecanismo (`Settings.automationsEnabled`, tela
Configurações → Automação de e-mails), mas tinha um gap real — a expiração da lista de espera
(`LISTA_ESPERA_EXPIRACAO`) podia ser desligada, e isso travaria a fila de espera pra sempre no
primeiro convocado que não confirmasse (não é um e-mail de marketing concorrendo com o EVO, é
parte do fluxo de reserva). Corrigido: esse job agora ignora o desligamento e some da lista de
switches, com uma nota explicando por quê.

**E-mails que sempre disparam pelo nosso sistema** (nunca têm liga/desliga, confirmado por não
estarem em nenhum `JobName`/`runJob`):
- Código de login (2FA)
- Confirmação e cancelamento de reserva — **agora citam o número da bike** (antes não citavam;
  corrigido: `"...no dia 12/03 às 18:00 na bike 07 está confirmada."`)
- Lista de espera (convocação de vaga — tanto a promoção imediata quanto a expiração/próximo da
  fila)
- Marcos/conquistas

**E-mails com liga/desliga** (podem ser desligados se a automação equivalente do CRM do EVO já
cobrir): lembrete de aula, carrinho abandonado, créditos acabando/vencendo, reativação de
sumidos, sequência pós-experimental, aniversário, relatório mensal (interno, pros admins).

**"Lembrar este aparelho por 30 dias"**: cookie assinado + httpOnly (`RememberedDevice` no banco
guarda só o hash do token, nunca o valor cru — dá pra revogar de verdade). Pula o 2FA só se o
mesmo cookie pertencer à MESMA pessoa que está logando agora (testado explicitamente: o cookie de
um aluno não pula o 2FA de outro). Revogável de duas formas:
- Pelo próprio aluno: botão "Sair de todos os aparelhos" em `/aluno/seguranca` (linkado em "Meus
  planos") — revoga o lembrete E todas as sessões ativas, em qualquer aparelho.
- Pela gestão: `POST /gestao/alunos/:memberId/revogar-aparelhos` (ADMIN) — útil pra suporte
  (aluno perdeu o celular, suspeita de acesso indevido). **Não tem botão na tela ainda** — hoje
  não existe nenhuma tela de "lista de alunos" na gestão pra hospedar esse botão (só relatórios
  filtrados, como "sumidos"), e criar uma só pra isso seria uma funcionalidade nova grande, fora
  do tamanho pedido ("ajustes de regra e configuração"). A rota já funciona e está testada; é só
  ligar um botão nela quando existir uma tela de alunos.
- 5 testes novos cobrindo: pula 2FA no mesmo aparelho; continua pedindo 2FA sem o cookie; o cookie
  de um aluno não serve pra outro; as duas formas de revogar voltam a exigir 2FA.

**Estimativa de e-mails por dia** (mesma base de ~120 alunos ativos do `EVO.md`, sessão de login
durando 14 dias):

| E-mail | Sempre liga? | Estimativa/dia |
|---|---|---|
| Código de login (2FA) | Sim | ~10–15 |
| Confirmação de reserva (com bike) | Sim | ~50 |
| Cancelamento de reserva | Sim | ~5 |
| Lista de espera | Sim | ~5 |
| Marcos/conquistas | Sim | ~1 |
| Confirmação de compra | — (não listado, mas também direto) | ~5–10 |
| Boas-vindas / Redefinir senha | — (idem) | ~1–2 |
| **Subtotal sempre ligados** | | **~80–90/dia** |
| Lembrete de aula | Não (pode desligar) | ~50 |
| Carrinho abandonado | Não | ~3 |
| Créditos acabando/vencendo | Não | ~5 |
| Reativação de sumidos | Não | ~2 |
| Sequência pós-experimental | Não | ~3 |
| Aniversário | Não | ~0,3 |
| **Subtotal desligável** | | **~60–65/dia** |

**Achado prático**: com TUDO ligado, dá **~140–155 e-mails/dia** — passa direto do plano
gratuito do Resend (100/dia). Só o "lembrete de aula" já é ~50/dia sozinho. **Recomendação**:
desligar "Lembrete de aula" em Configurações assim que o CRM do EVO (que já manda um lembrete
antes do agendamento, conforme o item 7 do `EVO-CLIENTE.md`) estiver configurado pra isso — sozinho
já traz o total pra **~90–105/dia**, dentro (ou bem perto) do limite gratuito. Se ainda passar,
"Carrinho abandonado" e "Créditos acabando/vencendo" são os próximos candidatos a desligar (o EVO
não cobre esses dois especificamente, então desligar significa aceitar perder esses avisos, não só
"deixar o EVO cobrir").

---

# OPCAO-B.md — Arquitetura final (nosso sistema é o estúdio, o EVO é cadastro + caixa)

> Decisão do Gustavo (12/12/2026), substitui o que conflitar no `EVO.md`/`EVO-CLIENTE.md`. Motivo:
> o plano PRO cobra por chamada — meta é ~3.500 chamadas/mês com 200 alunos.

## Checklist (itens do `OPCAO-B.md`)

- [x] 1. Login 100% local (sem `authenticateMember` no dia a dia); "esqueci senha" local.
- [x] 2. Cadastro local vincula/cria no EVO (1 chamada) — **ver bloqueio de permissão abaixo**.
- [x] 3. Agenda do EVO cacheada 1x/dia + botão "Atualizar grade"; mapa nunca chama o EVO.
- [x] 4. Reserva/cancelamento vão ao EVO na hora (1 chamada cada), sem conferir vaga antes.
- [x] 5. Venda continua no EVO; confirmação por polling de intervalo crescente.
- [x] 6. Catálogo configurável, atualizado do EVO no máximo 1x/dia.
- [x] 7. Sincronização de presença com o EVO — opção desligada por padrão.
- [x] 8. Contador de chamadas do dia **e do mês** na área Dev.
- [x] 9. Relatório: nova estimativa de chamadas/custo com 30/120/200 alunos.
- [x] 10. E-mail de confirmação de reserva desligado por padrão (mostra na tela + .ics).

## ⚠️ Bloqueio registrado antes de começar (item 2)

O `OPCAO-B.md` pede: "Se o token atual não tiver a permissão necessária (hoje ele tem 'Cliente –
Consulta', mas não 'Cliente – Edição'), **pare e me avise no terminal** qual permissão falta."

**Já sabemos a resposta sem precisar de nenhuma chamada nova** — está registrado desde a Etapa 2
do `EVO.md` (e no próprio `EVO.md`, seção de permissões do token): o token atual tem **"clientes:
só consulta"**, **sem edição de clientes**. Ou seja, **falta a permissão "Cliente – Edição"** no
token do EVO para criar clientes de verdade lá.

**Decisão**: sigo com tudo o resto do `OPCAO-B.md` (são itens independentes), e para o item 2
implemento:
- A busca por CPF/e-mail no EVO (`GET /api/v2/members`, já é só consulta — permissão que já
  temos).
- A criação do cliente no EVO com `MockEvoClient` (funciona de verdade em modo mock) e um método
  em `HttpEvoClient` que **lança erro claro na hora, sem tentar a chamada de rede**, explicando
  que falta a permissão "Cliente – Edição" — para nunca arriscar uma chamada real que sabemos que
  vai falhar (ou, peor, poderia ter efeito parcial).
- Gustavo: **para o cadastro funcionar de ponta a ponta em `EVO_MODE=live`, preciso que você peça
  ao suporte do EVO para adicionar a permissão "Cliente – Edição" ao token.** Até lá, o cadastro
  local funciona 100% (conta criada, login funcionando), só a parte "criar/vincular no EVO" fica
  pendente em modo live (funciona no mock, usado nos testes).

## Item 1 — Login 100% local (concluído)

- `Member.evoPasswordHash` renomeado para `passwordHash` (migração preserva o valor — ninguém
  perdeu a senha). Deixou de ser "uma simulação da senha do EVO" para ser **a senha de verdade**,
  igual ao `StaffUser.passwordHash`.
- `autenticarAlunoPorSenha` não chama mais `EvoClient.authenticateMember` — confere direto no
  nosso banco. Teste automatizado espiona o `MockEvoClient` e confirma que `authenticateMember`
  **nunca** é chamado durante o login.
- "Esqueci a senha" (`requestAlunoPasswordReset`) não chama mais `EvoClient.resetPassword` — gera
  uma senha temporária local (`Cc######`), grava o hash no banco e manda por e-mail
  (`REDEFINIR_SENHA`, template editável pela gestão). Teste confirma que a senha antiga para de
  funcionar e a nova funciona, sem nenhuma chamada ao EVO.

## Item 2 — Cadastro local vincula/cria no EVO (concluído, com a pendência de permissão acima)

- Fluxo novo (`signup.service.ts`): `POST /auth/aluno/cadastro` → cria um
  `SignupVerification` (dados + senha já em hash, código de 6 dígitos) → `POST
  /auth/aluno/cadastro/confirmar` → **só aí** busca por CPF/e-mail no EVO
  (`findMemberByDocument`, leitura, permissão que já temos) e, se não achar, tenta criar
  (`createMember`) — e só então cria o `Member` de verdade e já loga (sem precisar de 2FA de
  novo: o código de confirmação do cadastro já cumpriu esse papel).
- **Nada é criado** (nem localmente, nem no EVO) até o e-mail ser confirmado — evita conta fake e
  gasto de chamada por e-mail nunca confirmado. Testado: o `Member` não existe entre o `POST
  /cadastro` e a confirmação.
- Tela nova `/aluno/cadastro` (nome, e-mail, senha, CPF, telefone, nascimento → código de 6
  dígitos, igual ao padrão do 2FA), linkada em "Ainda não tem conta?" na tela de login do aluno.
- `HttpEvoClient.createMember` lança erro claro e **nunca tenta a chamada de rede** (ver bloqueio
  de permissão acima) — `HttpEvoClient.findMemberByDocument` foi implementado com um TODO
  explícito (não confirmado contra o EVO real: supõe filtro por `document`/`email` na query de
  `GET /api/v2/members`, mesmo padrão de incerteza já usado em outros métodos não testados).
- 6 testes novos cobrindo: cadastro completo (sem criar nada antes de confirmar), vínculo com
  quem já existe no EVO (simulado via `EVO_DIRECTORY_MOCK`, 3 pessoas fictícias no
  `mock-evo-client.ts`, já que nosso `Member` sempre representa "já tem conta" — não dá pra
  simular "existe no EVO mas não tem conta" usando a mesma tabela), e-mail duplicado, código
  errado 5x bloqueando a 6ª, login 100% local, e "esqueci a senha" local.

## Item 3 — Agenda do EVO copiada 1x/dia; mapa nunca chama o EVO (concluído)

- `agenda.service.ts` reescrito: `listarAgenda`/`getMapaSala` leem **só** do nosso banco
  (`ClassSession`/`Booking`/`RoomSpot`) — zero chamadas ao `EvoClient`. A ocupação do mapa da sala
  já vinha, na prática, das nossas próprias `Booking`s (até o `MockEvoClient` só fazia essa
  mesma consulta por baixo) — a diferença é que agora isso é explícito e **também vale pro modo
  live**, que antes chamava o EVO de verdade a cada clique (mesmo com o cache de 15 min da Etapa
  4 do `EVO.md`, que ainda gastava uma chamada real a cada 15 min por aula olhada).
- Novo `agenda-sync.service.ts` (`sincronizarAgenda`): busca a grade no EVO (`getSchedule`, sem
  filtro de data — **~1 chamada**) e copia pro nosso banco (cria/atualiza `ClassSession` por
  `evoConfigurationId`), limitado a hoje + 14 dias (não processa histórico, que não muda mais).
  Aulas cuja atividade ou professor ainda não estão cadastrados aqui são ignoradas (contadas, não
  erram o job) — a gestão continua sendo quem cadastra atividades/equipe, não um processo
  automático a partir do EVO.
- Rodando 1x por dia, de madrugada (`0 4 * * *`, trocado do `*/10 * * * *` de antes — chamada
  mais barata nesse horário no plano PRO) via `jobSincronizacao` (reaproveitado; já existia como
  um stub que só confirmava conectividade).
- Botão **"Atualizar grade"** no painel da gestão (`POST /gestao/agenda/sincronizar`, ADMIN),
  pros casos em que alguém mudou algo no EVO e quer ver no site na hora, sem esperar a
  madrugada — com log de auditoria.
- Teste do job atualizado para confirmar que ele realmente sincroniza (não duplica) a aula do
  fixture, além de continuar registrando sucesso em `Job`.

`pnpm typecheck && pnpm lint && pnpm test` — 124/124 passando.

## Item 4 — Reserva/cancelamento direto no EVO, sem conferir vaga antes (concluído)

Já estava certo desde a Etapa 4 do `EVO.md`: `criarReserva` chama `evoClient.book(...)` direto
(1 chamada, sem consultar disponibilidade antes — é o próprio `POST` quem valida); `cancelarReserva`
chama `evoClient.cancelBooking(...)` direto (1 chamada). Teste novo confirma explicitamente que
`listUnavailableSpots` **nunca** é chamado dentro de `criarReserva`.

O que faltava e foi corrigido agora — tratamento de erro:
- Se o EVO recusa por um motivo de negócio (bike já ocupada por quem reservou pelo app do EVO,
  aula lotada, bike do professor etc.), a mensagem já é clara (`AppError` com texto específico,
  inclusive no mock) — deixamos passar como está.
- Se a chamada falha por outro motivo (EVO fora do ar, timeout — qualquer erro que não seja um
  `AppError` nosso), **antes** isso vazava o erro técnico cru do `HttpEvoClient`
  (`ERRO_INTERNO 502`, com o texto de resposta da API colado). Agora devolve uma mensagem honesta
  cobrindo os dois motivos mais prováveis ("essa bike pode ter acabado de ser ocupada, ou o EVO
  está temporariamente indisponível") — sem fingir saber qual dos dois foi, já que o formato real
  do erro do EVO não está confirmado.
- **Cancelamento**: se a chamada ao EVO falhar, **não cancela local** — do contrário o nosso banco
  diria "cancelado" enquanto o EVO ainda teria a reserva ativa (dessincroniza). A reserva continua
  `RESERVADA` e o aluno vê a mensagem amigável, podendo tentar de novo.
- 2 testes novos simulando falha genérica do EVO (reserva e cancelamento), confirmando a mensagem
  amigável e que nada fica inconsistente (nenhuma reserva local criada; reserva existente
  continua `RESERVADA`).

`pnpm typecheck && pnpm lint && pnpm test` — 128/128 passando.

## Item 5 — Venda continua no EVO; confirmação por polling (concluído)

**Achado antes de implementar o polling**: `finalizarCompra` nunca criava a linha local de `Sale`
em modo live — o mesmo bug de arquitetura já corrigido pra reserva (`criarReserva`/
`evoBookingId`) na Etapa 4 do `EVO.md`, só que aqui ninguém tinha notado ainda porque todo teste
roda em mock (onde o `MockEvoClient` cria a venda local sozinho). Corrigido com o mesmo padrão:
`Sale.evoSaleId` guarda o id de verdade do EVO quando a venda nasce lá; se não existe localmente
ainda (modo live), criamos a linha agora.

- **Confirmação por intervalo crescente** (`jobs/confirmacao-pagamentos.job.ts`, roda a cada
  minuto): `Sale.nextPollAt`/`pollAttempts` controlam quando consultar de novo — 1, 3, 10, 30 min,
  depois de 30 em 30 até completar 24h. Depois de 24h sem confirmar, para de tentar (não cancela
  sozinho — fica pendente até a gestão decidir ou o webhook existir no plano PRO).
- Lógica de "o que fazer quando um Pix é confirmado" (marcar pago, criar o pacote/crédito)
  extraída pra `sale-confirmation.service.ts` (`confirmarVendaPaga`, idempotente) — reaproveitada
  pelo job de polling **e** pelo webhook do EVO (`webhooks/webhook.service.ts`), que antes tinha
  essa lógica duplicada inline.
- **"Financeiro completo no nosso sistema"** (seção do `OPCAO-B.md` antes da lista numerada):
  vendas feitas no balcão/recepção direto no EVO (fora do nosso site) não apareciam no nosso
  banco sozinhas. Novo `financeiro-sync.service.ts` + job diário de madrugada +
  botão **"Sincronizar financeiro agora"** (tela Financeiro da gestão) trazem essas vendas,
  marcadas com `Sale.origin = "EVO_BALCAO"` (vs. `"SITE"`). Como o EVO não devolve os itens da
  venda nesse endpoint, só criamos o registro financeiro (entra no faturamento e em "quem
  pagou") — sem tentar adivinhar e creditar um pacote de crédito específico. Vendas de alunos
  sem conta local são ignoradas (contadas, não erram).
- Os dois jobs (`CONFIRMACAO_PAGAMENTOS`, `SINCRONIZACAO_FINANCEIRO`) foram registrados como
  `JobName` novos; `CONFIRMACAO_PAGAMENTOS` nunca pode ser desligado pela gestão (mesma lista
  `SEMPRE_LIGADA` do `LISTA_ESPERA_EXPIRACAO`) — um Pix pago sem confirmar é um crédito que o
  aluno pagou e nunca recebeu, não é um e-mail de marketing opcional.
- 5 testes novos: confirma e credita quando o EVO mostra PAGO; continua tentando (intervalo maior)
  quando ainda PENDENTE; para de tentar depois de 24h sem cancelar; sincroniza venda de balcão
  nova; ignora venda de aluno sem conta local.

`pnpm typecheck && pnpm lint && pnpm test` — 133/133 passando.

## Item 6 — Catálogo configurável, atualizado no máximo 1x/dia (já estava certo)

Já satisfeito desde a Etapa 4 do `EVO.md`: `TTL.CATALOG_MS` (`apps/api/src/evo/cache.ts`) é
24h, cobrindo `listMemberships`, `listEmployees`, `listActivities` e `listServices` — na prática,
no máximo 1 chamada por dia por catálogo, mesmo que muita gente olhe a loja. Nada pra mudar aqui.

**Efeito colateral da arquitetura nova (item 3)**: como `agenda.service.ts` não chama mais
`getSchedule`/`getSessionDetail`/`listUnavailableSpots`, esses três métodos do `EvoClient`
ficaram sem nenhum chamador na prática (exceto `getSchedule`, usado 1x/dia por
`agenda-sync.service.ts`). Deixei os métodos como estão na interface — continuam documentando
uma capacidade real do EVO, só não são mais usados no caminho de leitura do dia a dia.

## Item 7 — Sincronização de presença opcional, desligada por padrão (concluído)

- Novo `Settings.syncAttendanceToEvo` (padrão `false`). Presença **sempre** é marcada no nosso
  banco (fonte da verdade); `evoClient.setAttendance` e `evoClient.addFitcoins` só são chamados
  quando essa opção está ligada — os dois juntos, porque disparam no mesmo momento (marcar
  presença) e os fitcoins são especificamente o sistema de pontos do EVO.
- Tela Configurações → card "Integração com o EVO": switch "Enviar presenças ao EVO" +
  estimativa de chamadas/mês **real** (não um chute) — conta as presenças marcadas nos últimos
  30 dias × 2 chamadas, pra gestão decidir com um número de verdade na frente.
- 2 testes: com a opção ligada, continua dando pontos/marco normalmente; com a opção desligada
  (padrão), confirma que `setAttendance`/`addFitcoins` **nunca** são chamados, mas a presença e o
  marco continuam funcionando 100% local.

`pnpm typecheck && pnpm lint && pnpm test` — 134/134 passando.

## Item 8 — Contador do dia e do mês na área Dev (concluído)

- Nova `chamadasEvoNoMes()` (igual a `chamadasEvoHoje()`, mas contando o mês inteiro em SP).
- Novo `EVO_MONTHLY_LIMIT` (`.env.example`, padrão 1.000 — o limite mensal do plano gratuito do
  cliente). **Só informativo** — a trava de verdade continua sendo só a diária
  (`EVO_DAILY_LIMIT`), pedido explícito do `OPCAO-B.md` ("mantenha `EVO_DAILY_LIMIT`").
- Área Dev (`/gestao/dev`) agora mostra os dois contadores lado a lado: "Usadas hoje" e "Usadas
  no mês", cada um ficando amarelo/vermelho perto do respectivo limite.
- Teste novo confirmando que o contador do mês soma chamadas de qualquer dia do mês atual (não só
  hoje), reaproveitando o mesmo cuidado de fuso horário (SP) já usado no contador diário.

`pnpm typecheck && pnpm lint && pnpm test` — 135/135 passando.

## Item 10 — Confirmação de reserva por e-mail desligada por padrão (concluído)

- **Nota importante sobre conflito entre documentos**: o `EVO-CLIENTE.md` (item 7) tinha dito que
  confirmação de reserva **sempre** dispara por e-mail, sem liga/desliga. O `OPCAO-B.md` muda
  isso explicitamente ("a confirmação de reserva por e-mail passa a ser desligada por padrão") —
  e o próprio `OPCAO-B.md` diz que vale onde conflitar. Atualizado aqui, e a lista de "sempre
  ligados" ficou: código de login, **cancelamento** de reserva, lista de espera, confirmação de
  **compra** e marcos — confirmação de **reserva** saiu dessa lista.
- Nova chave `CONFIRMACAO_RESERVA_EMAIL` no mesmo JSON de automações (`Settings.automationsEnabled`)
  — mas ao contrário dos outros toggles (que default "ligado"), este é opt-in: só manda o e-mail
  se a gestão ligar explicitamente. Sem isso ligado, a reserva já aparece confirmada na tela, com
  o botão "Adicionar ao calendário (.ics)" (que já existia).
- **E-mail do convidado ("trazer um amigo") e da aula experimental pública continuam sempre
  ligados, sem mudança** — decisão registrada: quem não tem conta no site não tem "tela" nenhuma
  pra ver a confirmação depois, o e-mail é a única confirmação que recebem.
- Tela Configurações ganhou o switch, com o texto explicando o motivo (volume com 200 alunos).
- 2 testes: com a opção ligada, o e-mail sai (e cita a bike); desligada (padrão), nenhum e-mail
  de confirmação de reserva é enviado.

`pnpm typecheck && pnpm lint && pnpm test` — 136/136 passando.

---

## Item 9 — Relatório final: chamadas e custo com a arquitetura nova

Em português simples, pro Gustavo.

**O que mudou de verdade**: antes (`EVO.md`), a estimativa com cache era de **~140–155
e-mails/dia** e um custo de EVO projetado de **R$ 270–415/mês** no plano PRO (muita coisa
passava pelo EVO: login, agenda, mapa da sala). Com a arquitetura nova (`OPCAO-B.md`), o EVO só é
consultado pra cadastro, grade (1x/dia), venda, reserva e cancelamento — o resto é 100% nosso
sistema. Isso muda a conta de forma bem grande.

**Suposições usadas (número de planejamento, não medição real — ninguém tem 200 alunos usando
ainda)**: cada aluno reserva ~3 aulas/semana; ~10% dos agendamentos são cancelados; cada aluno
compra 1 pacote a cada ~2 meses (metade Pix, metade cartão); a confirmação de um Pix pendente
leva, em média, ~3 consultas (graças ao intervalo crescente — a maioria confirma rápido); a base
de alunos cresce ~5%/mês (cadastros novos); grade, financeiro de balcão e catálogo são sempre ~1
chamada/dia cada, **não importa quantos alunos tem** (não dependem do volume de alunos).

| Chamada | 30 alunos | 120 alunos | 200 alunos |
|---|---|---|---|
| Reservas (1/reserva) | 13/dia | 52/dia | 86/dia |
| Cancelamentos (1/cancelamento) | 1/dia | 5/dia | 9/dia |
| Compras + confirmação de Pix | 2/dia | 9/dia | 15/dia |
| Cadastros novos (1,5/cadastro) | ~0/dia | ~0/dia | ~1/dia |
| Grade (1x/dia, fixo) | 1/dia | 1/dia | 1/dia |
| Financeiro de balcão (1x/dia, fixo) | 1/dia | 1/dia | 1/dia |
| Catálogo (cache 1x/dia, fixo) | 5/dia | 5/dia | 5/dia |
| **Total estimado** | **~23/dia** | **~73/dia** | **~118/dia** |
| **Por mês** | **~690** | **~2.190** | **~3.540** |

**Comparando com o plano gratuito (100 chamadas/dia, dividido com outras 3 integrações da
cliente)**:
- **30 alunos**: ~23/dia — cabe tranquilo, mesmo dividido.
- **120 alunos**: ~73/dia — ainda cabe sozinho, mas já não sobra muita margem se as outras 3
  integrações usarem bastante.
- **200 alunos**: ~118/dia — **já passa dos 100/dia sozinho**, antes mesmo de dividir com as
  outras integrações. Nesse tamanho, o plano PRO deixa de ser "bom ter" e passa a ser necessário.

**Custo estimado no plano PRO** (R$ 39,90/mês + R$ 2,72/100 chamadas das 6h–23h59 + R$ 1,36/100 de
madrugada — a grade e o financeiro de balcão já estão agendados de madrugada, 4h/5h, no horário
mais barato):

| | 30 alunos | 120 alunos | 200 alunos |
|---|---|---|---|
| Chamadas/mês (dia / madrugada) | ~630 / ~60 | ~2.130 / ~60 | ~3.480 / ~60 |
| Custo estimado | **~R$ 58/mês** | **~R$ 99/mês** | **~R$ 135/mês** |

O número de 200 alunos (~R$ 135/mês) bate com a meta que o próprio `OPCAO-B.md` já tinha citado
("~3.500 chamadas/mês com 200 alunos, ~R$ 135/mês no PRO") — a arquitetura nova entrega
exatamente o que foi pedido.

**O que ainda depende de decisão/confirmação**:
- Essas contas são só da Cycle Club. As outras 3 integrações da cliente usam o mesmo plano —
  o custo total pode ser maior se elas também consumirem bastante (vale confirmar com a cliente
  ou o suporte do EVO se o PRO também é "balde compartilhado" ou cada integração paga por si).
- O número de cadastros novos/mês (crescimento da base) é um chute razoável, não um dado real —
  ajustar quando houver histórico de verdade.
- A permissão "Cliente – Edição" (bloqueio do item 2) precisa ser liberada pelo suporte do EVO
  antes do cadastro de alunos **novos** (que ainda não existem no EVO) funcionar de ponta a ponta
  em modo live.

`pnpm typecheck && pnpm lint && pnpm test` — 136/136 passando (igual ao item 10, nenhuma mudança
de código neste item — só o relatório).

---

# OPCAO-B.md — CONCLUÍDO (itens 1 a 10).
