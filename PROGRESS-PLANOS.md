# PROGRESS-PLANOS.md — Tabela de preços oficial + pré-venda

## [RESUMO PARA O GUSTAVO]

**Terminei tudo que estava no `PLANOS.md`.** Está tudo na `master`, testado, e o
`pnpm dev` está rodando.

### O que ficou pronto

- **O bug do "null"** na tela da aula (item 0) está corrigido — a tela agora busca a
  própria aula, não depende mais do link que trouxe o aluno até ali. Dá pra conferir
  com um F5 na tela ou abrindo o link direto: antes quebrava, agora mostra a aula
  certa sempre.
- **Os 14 planos oficiais da Flávia** ("CC ADDON 4/8/ILIM", "CC COMBO 4/8/ILIM",
  "CC STUDIO ANUAL/MENSAL", "CC PACOTE 5/10/20", "CC AVULSA", "CC AVULSA ALUNO",
  "CC EXPERIENCIA") estão cadastrados com os preços das 3 fases exatamente como na
  tabela que ela mandou. A gestão edita preço, datas das fases e o ID do contrato do
  EVO em **Gestão → Pacotes e planos** e **Gestão → Fases de preço e pré-venda**.
  Nada disso está fixo no código.
- **As regras de crédito**: os planos de 4/8 aulas renovam todo mês sem acumular; os
  ilimitados só deixam reservar 1 aula por dia; a primeira experiência só pode ser
  comprada 1 vez por CPF (mesmo trocando de conta); o add-on e a avulsa do aluno só
  vendem pra quem já é aluno Overall (checado automaticamente, 1 vez só); aula dura
  45 minutos e avisa "chegue 15 min antes"; a agenda mostra "Reservas abrem na
  inauguração, 6 de março" antes da data (editável).
- **A página de pré-venda** já está na home (`/`): contagem regressiva até 6 de
  março, os planos agrupados (já é aluno Overall / combo / só studio), o contador de
  vagas de fundador (60 ilimitados, com trava de verdade quando acabar) e a galeria
  "Fotos do projeto" com espaços reservados — só falta a Flávia mandar as fotos de
  verdade.
- O demo (`pnpm demo` / `pnpm seed`) já cria tudo isso pronto: os 14 planos, alunos
  de exemplo em cada tipo de plano, 24 de 60 vagas de fundador já "vendidas" (pra não
  parecer nem vazio nem lotado), e as aulas já são de 45 minutos.

### O que depende da Flávia

1. **As fotos do projeto** — a galeria já está pronta pra receber (Gestão → Fases de
   preço e pré-venda → "Enviar foto"), só falta ela mandar.
2. **Cadastrar os 14 planos no EVO com os nomes exatos "CC ..."** (a lista completa
   está na tabela do `PLANOS.md` e também aparece na tela Gestão → Pacotes e planos)
   e marcar **"Permitir uso do contrato em integrações externas"** em cada um.
3. **Me passar o ID de cada contrato no EVO** — tem um campo pra cada fase
   (pré-venda/inauguração/regular) de cada plano, em Gestão → Pacotes e planos →
   Editar. A venda continua acontecendo pelo checkout do EVO, isso é só pra gente
   saber qual contrato bater com qual plano.

### Como mostrar na reunião de segunda

Abra a home (`/`) e role até a seção "Pré-venda" — a contagem regressiva, os planos
e o contador de fundador já aparecem com os dados de demonstração. Se quiser mostrar
a gestão editando um preço ou a data da inauguração, é em **Gestão → Fases de preço
e pré-venda**. Pode usar a versão que está rodando agora sem medo — tudo passou nos
testes automatizados e eu conferi na tela, manualmente, antes de fechar.

---

## Checklist

- [x] 0. Bug: `null`/mapa de bikes não aparece na tela da aula + varredura geral
- [x] 1. Catálogo com 3 fases de preço (configurável na gestão)
- [x] 2. Regras de crédito e reserva
- [x] 3. Página pública de pré-venda
- [x] 4. Dados de demonstração e verificação
- [x] 5. Resumo para o Gustavo

Decisões tomadas sem perguntar vão para `DECISIONS.md`.

---

## Detalhes técnicos

### Item 0 — bug do `null` / mapa de bikes sumido

**Causa raiz:** a tela `/aluno/agenda/[sessionId]` não buscava os próprios
dados — ela lia atividade, horário, professor, capacidade e ocupação da
**query string** da URL que a trouxe até ali (`?atividade=...&professor=...`).
Qualquer acesso que não viesse exatamente por aquele link — link direto,
favorito, atualização de página (F5), ou o navegador descartando os
parâmetros — chegava com a query string vazia, e a tela mostrava
`"· null – null · Professor(a) null"` e nenhum mapa de bike (porque
`modalidade` também vinha `null`, então `isBike` dava falso).

**Correção (raiz, não paliativa):** a tela agora busca a própria aula pelo
`id`, sempre:
- Novo endpoint `GET /aluno/agenda/:sessionId` (`agenda.service.ts`:
  `obterSessaoDaAgenda`, `agenda.routes.ts`), que devolve a aula pelo id,
  igual ao formato que `listarAgenda` já usa.
- `apps/web/app/aluno/agenda/[sessionId]/page.tsx` reescrita para usar
  `useApiData` com esse endpoint, com skeleton de carregamento e um estado
  vazio ("Aula não encontrada") quando o id não existe mais ou não pertence
  à unidade — nunca mais texto cru de `null`.
- `apps/web/app/aluno/page.tsx`: o link para o detalhe virou só
  `/aluno/agenda/${sessionId}`, sem nenhum parâmetro na URL.
- `e2e/fixtures.ts`: `urlDetalheAgenda()` simplificada (só monta a URL pelo
  id; parou de montar a query string antiga).
- `scripts/shots.mjs`: `acharSessionIdAluno()` agora procura especificamente
  uma aula de modalidade BIKE nos próximos 14 dias (antes pegava a primeira
  aula de qualquer modalidade — por isso a captura nunca mostrava o mapa).

**Varredura geral de `null`/`undefined`/`NaN` visíveis:** revisei todo
`apps/web/app` procurando o mesmo padrão (tela dependendo de `searchParams`
para o conteúdo principal, campos opcionais interpolados em template
string sem `??`, interfaces com campos opcionais renderizados direto em
JSX). Os únicos outros dois usos de `searchParams` (`professor/ajustes` e
`professor/substituicoes`) só usam o valor pra **pré-preencher** um campo de
formulário, já com `?? ""`, e não são a fonte de dados exibida na tela — não
têm o mesmo problema. Não encontrei mais nenhum caso.

**Validação:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (162 testes),
`pnpm e2e` (57 testes, incluindo a tela corrigida) e `pnpm shots depois`
(194 capturas, 0 falhas) — tudo verde. Captura
`aluno-agenda-sessao-390x844.png` confirmada visualmente: mostra
"Bike · 06:00 – 06:50 · Professor(a) Fábio Nogueira" e o mapa de 18 bikes +
vaga do professor, sem nenhum `null`.

### Item 1 — catálogo com 3 fases de preço

**Schema (`Product`):** além do `priceCents` que já existia (agora é sempre o
preço da fase **regular**), ganhou `priceCentsPreVenda`/`priceCentsInauguracao`
(nulo = usa o preço regular também nessa fase — comportamento antigo
preservado pra produtos sem fase, como eventos especiais), `disponivelPreVenda`
(pra planos como o CC STUDIO MENSAL, que não vende na pré-venda),
`evoContratoIdPreVenda/Inauguracao/Regular` (só anotação pra gestão — a venda
em si continua pelo `evoMembershipId` já existente, como no `OPCAO-B.md`),
`code` (o "CC ..."), `creditRule`, `requiresOverallContract` e `maxUsosPorCpf`.
`Settings` ganhou as datas das fases (`inauguracaoEm`, `precoRegularDesdeEm`) e
`founderLimiteIlimitados`.

**Uma data só entre pré-venda e inauguração** (não duas): a tabela da Flávia
fala em "pré-venda até 05/03" e "inauguração em março" como se fossem dois
limites, mas é um corte só (05/03 termina quando 06/03 começa). Editar as duas
pontas separadamente só abriria espaço pra uma contradição — ver `DECISIONS.md`.

**`pricing-phase.service.ts`** calcula a fase atual pela data e o preço vigente
de cada produto; `catalog.service.ts` e `cart.service.ts` usam isso em vez do
preço fixo do cadastro. Produto sem venda na fase some da loja (não aparece com
preço errado).

**Gestão:** `Gestão → Pacotes e planos` ganhou os campos novos no
criar/editar (código, as 3 fases de preço, IDs do contrato EVO por fase, regra
de crédito, "exige contrato Overall", "limite por CPF"). Nova tela
`Gestão → Fases de preço e pré-venda`: editar as datas das fases + limite de
fundadores, ver o contador de vagas e lançar venda de balcão manual, e
upload/remoção das fotos do projeto.

### Item 2 — regras de crédito e reserva

- **4/8 aulas por mês, sem acúmulo** (`creditRule: "MENSAL_SEM_ACUMULO"`): job
  diário novo (`renovacao-creditos-mensal.job.ts`) reseta os créditos pro valor
  cheio do plano a cada 30 dias corridos a partir da última renovação — nunca
  soma o que sobrou. Marcado como automação sempre ligada (não dá pra desligar
  pela gestão), igual à confirmação de pagamentos: desligar deixaria o aluno
  sem crédito nenhum pro resto do contrato anual.
- **Ilimitado, no máximo 1 reserva por dia** (`creditRule: "UM_POR_DIA"`):
  checado pelo **dia da aula** (não "hoje" na hora do clique, por causa do
  "repetir reserva" que cria reservas pra semanas futuras) — mensagem clara na
  segunda tentativa.
- **Cancelamento até 3h antes / no-show consome o crédito**: já estava correto
  (`EVO-CLIENTE.md` item 5, `Settings.cancellationHours` default 3). Adicionei
  um teste explícito confirmando que marcar falta não devolve o crédito (o
  crédito já tinha sido consumido na reserva).
- **Add-on e Avulsa Aluno exigem contrato Overall ativo**: checado no EVO 1
  vez na compra (`EvoClient.temContratoOverallAtivo`, novo — reaproveita a
  mesma chamada de `getMemberMemberships`, sem gastar uma chamada extra do
  limite diário) e guardado em `Member.overallContratoAtivo` — nunca checado
  de novo depois.
- **Primeira experiência, 1 por CPF pra sempre**: checado em todas as contas
  (não existe exclusão de conta de verdade hoje — é um pedido manual, ver
  `SEGURANCA.md` item A12 — então "todas as contas" já cobre "inclusive
  excluídas").
- **45 minutos + "chegue 15 min antes"**: grade do seed ajustada pra 45 min;
  o aviso aparece na tela de confirmação da reserva e nos e-mails de
  confirmação/lembrete.
- **Agenda só mostra aulas do studio**: já era assim por construção (o sistema
  só sincroniza a grade do Cycle Club do EVO, nunca aulas gerais da Overall) —
  nada pra mudar aqui, só confirmado.
- **Pré-lançamento da agenda**: antes da data de inauguração, a tela mostra
  "Reservas abrem na inauguração" no lugar da lista vazia genérica.

### Item 3 — página pública de pré-venda

Nova seção na home (`components/marketing/PreVendaSection.tsx`), que some
sozinha fora da fase de pré-venda: contagem regressiva até a inauguração,
"menor preço do studio, travado por 12 meses", os planos agrupados (Já sou
aluno Overall / Combo / Só studio) com o texto de pagamento de cada um, o
aviso do combo, o contador de vagas de fundador e a galeria "Fotos do
projeto" (fotos reais da gestão + espaços de exemplo até a Flávia mandar).

**Limite de 60 fundadores**: contado por linhas em `FounderSlot` — a venda
pelo site cria a linha sozinha na confirmação do pagamento; a venda de balcão
(recepção, direto no EVO) é lançada à mão pela gestão, porque a sincronização
noturna de vendas de balcão não sabe **qual produto** foi vendido (o EVO mock
só devolve o total, não os itens — mesma limitação já documentada no
`financeiro-sync.service.ts` existente). O limite é checado antes de pagar
(`finalizarCompra`), não só na tela.

**Upload de fotos**: local (disco, sem nuvem — `@fastify/multipart` +
`@fastify/static`), aceita WebP/JPEG/PNG até 8MB. Não converte pra WebP no
servidor de propósito (evita uma dependência nativa de imagem só pra isso,
ver `DECISIONS.md`) — a tela da gestão já recomenda WebP.

**Rodapé** atualizado com o texto oficial: "Cycle Club Overall · dentro da
Overall Sports — Butantã, São Paulo".

### Item 4 — dados de demonstração e verificação

**Seed:** catálogo trocado pelos 14 planos/pacotes reais com os preços certos
das 3 fases; garante pelo menos 1 aluno de demonstração em cada um dos 8
planos mensais (não só por sorteio); aulas da grade semanal em 45 min;
contador de fundadores em 24/60 (parcial, nem vazio nem cheio); "CC
Experiência" agora custa R$39 de verdade (antes era R$0/cortesia).

**Bug achado rodando o seed de novo**: `clearDatabase()` tinha uma lista fixa
de tabelas e não sabia dos dois modelos novos (`FounderSlot`, `ProjectPhoto`)
— todo `pnpm seed`/`pnpm demo` depois do primeiro ia quebrar com erro de chave
estrangeira. Corrigido.

**Testes automatizados** cobrindo cada cenário pedido: renovação mensal sem
acúmulo, trava de 1 reserva/dia, 1 experiência por CPF (inclusive entre contas
diferentes), cancelamento dentro/fora do prazo, no-show, troca de fase de
preço pela data, limite de 60 fundadores, contrato Overall ativo/recusado
(os dois casos simulados no mock), pré-lançamento da agenda.

**Corrida real achada na suíte de e2e inteira** (só aparecia rodando tudo
junto, não um arquivo sozinho): dois arquivos diferentes usando a mesma conta
de teste compartilhada mexiam no mesmo carrinho ao mesmo tempo (detalhes em
`DECISIONS.md`). Corrigido reorganizando os testes.

**Validação final, tudo verde:**
- `pnpm typecheck` / `pnpm lint` / `pnpm test` — 183 testes de API + 2 de
  shared, nas 3 packages.
- `pnpm e2e` — 60 testes, incluindo o fluxo de compra de plano mensal e a
  página de pré-venda, 2 rodadas seguidas sem falha.
- `pnpm shots depois` — 198 capturas, 0 falhas. Conferido visualmente: home
  (seção de pré-venda), Gestão → Pacotes e planos (tabela com os 14 códigos e
  as 3 fases de preço), Gestão → Fases de preço e pré-venda, Loja do aluno —
  nenhuma tela mostra `null`/`undefined`/`NaN`.
- `pnpm seed` rodado do zero (`prisma migrate reset --force` + seed) pra
  confirmar que todo o histórico de migrações aplica limpo numa base nova.

### Item 5 — ver o resumo no topo deste arquivo.

---

## Ajustes pré-venda (AJUSTES-PREVENDA.md, 18/12)

Correções vistas nas capturas de 17/12, todas conferidas de novo olhando as capturas (não só pelos testes):

1. **Fonte quebrando acentos**: a Batsand (fonte pincelada) não tinha nenhum glifo acentuado — nem maiúsculo nem
   minúsculo (conferido direto na tabela `cmap` do arquivo) — por isso "INAUGURAÇÃO" virava "INAUGURAção" no meio da
   palavra. Trocada pela Permanent Marker (Google Fonts), que cobre os acentos do português e mantém a pegada de
   pincelada. Único outro lugar que usava essa fonte era o título de login/cadastro, sem acento nesse texto — sem
   mais nenhum caso pra revisar.
2. **Nomes internos "CC ..." pro público**: todo produto ganhou um nome de exibição editável na gestão
   (`Gestão → Pacotes e planos`) — usado agora na pré-venda, na Loja do aluno, no carrinho, em "Meus planos" e no
   e-mail de confirmação de compra. Nunca mais aparece "CC ..." fora da gestão. Add-on mostra o preço com "+" (ex.:
   "+R$ 89,00/mês").
3. **Faltavam planos na pré-venda**: agora aparecem os pacotes 5/10/20, a aula avulsa e a primeira experiência
   (estas duas últimas com card e botão próprios, em destaque). Texto de pagamento: 1 linha curta por card, o texto
   completo só 1 vez, no fim da seção inteira.
4. **Mapa de bikes cortado em 360/390px**: a grade usava um piso de 44px por célula que não cabia em 9 colunas — as
   células agora encolhem pra caber sempre inteiras (`minmax(0,1fr)` + `aspect-square`), sem precisar de scroll.
   Conferido nas duas larguras (360 e 390, adicionadas em `pnpm shots`).
5. **"Sua bike: 0–"**: bug de `padStart` aplicado por engano ao texto de espaço reservado — agora mostra
   "Escolha uma bike no mapa" até o aluno escolher.
6. **Rodapé "Bike indoor, HIIT, Bootcamp e Gym"**: conferido contra a grade semanal do seed — as 4 modalidades
   existem de verdade (ver `SLOTS` em `apps/api/prisma/seed.ts`). Texto mantido, nenhuma dúvida a anotar.

Validação: `pnpm typecheck && pnpm lint && pnpm test` (189 + 2), `pnpm e2e` (60, suíte inteira), `pnpm shots depois`
(247 capturas, 0 falhas, em 360/390/820/1180/1440) — tudo verde. Capturas da home e da aula com mapa conferidas
visualmente nas 3 larguras pedidas.
