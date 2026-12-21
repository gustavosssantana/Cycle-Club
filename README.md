# Cycle Club — Plataforma

Plataforma da Cycle Club (bike indoor, HIIT, Bootcamp e Gym — Overall Academia de Esportes):
back-end completo, front-end funcional e integração com o EVO preparada (hoje em modo simulado).

> Este README é atualizado ao longo das fases do projeto. Veja `PROGRESS.md` para o andamento
> e `DECISIONS.md` para decisões tomadas sem confirmação prévia.

## Stack

- **Monorepo pnpm**: `apps/api` (Fastify + Prisma + Zod), `apps/web` (Next.js App Router + Tailwind),
  `packages/shared` (tipos e schemas Zod compartilhados).
- **Banco:** SQLite em desenvolvimento (schema Prisma compatível com PostgreSQL em produção).
- **Jobs:** agendador interno (`node-cron`) + tabela `Job` no banco.
- **E-mail:** `DevMailer` (grava no banco, visível em "Caixa de e-mails (dev)" na gestão) ou
  `ResendMailer` (envio real), controlado por `MAIL_MODE`.
- **EVO:** `MockEvoClient` (dados falsos locais, rodando hoje) ou `HttpEvoClient` (chamadas reais,
  desligado até termos as credenciais), controlado por `EVO_MODE`.

## Como instalar

Requer Node.js ≥ 22 e pnpm (`npm i -g pnpm` se não tiver).

```bash
pnpm install
cp .env.example apps/api/.env   # edite se precisar (os valores padrão já funcionam em dev)
```

## Como rodar

```bash
pnpm --filter @cycle-club/api run prisma:migrate   # cria/atualiza o banco SQLite local
pnpm seed       # popula o banco com dados falsos realistas (~120 alunos, 12 meses de histórico)
pnpm dev        # roda a API (http://localhost:3333) e o front (http://localhost:3000)
```

- Site: http://localhost:3000 · Documentação da API (Swagger): http://localhost:3333/docs
- Caixa de e-mails (dev), simulador de webhooks do EVO e status dos jobs: dentro da área de
  gestão, menu "Dev" (só funciona com `NODE_ENV=development` na API).
- O front (`apps/web`) assume a API em `http://localhost:3333`. Para apontar para outro endereço,
  crie `apps/web/.env.local` com `NEXT_PUBLIC_API_URL=http://seu-endereco`.

## Como testar

```bash
pnpm test        # testes de unidade e integração (Vitest)
pnpm typecheck    # checagem de tipos em todos os pacotes
pnpm lint         # lint em todos os pacotes
pnpm build        # build de produção de tudo
```

## Backup e restauração

> SEGURANCA.md item A15 — o servidor é da cliente, então é importante ter um jeito simples de
> fazer backup e, se precisar, restaurar o banco.

**Fazer backup:**

```bash
pnpm backup
```

- Em desenvolvimento (SQLite): copia `apps/api/prisma/dev.db` para `apps/api/backups/backup-<data>.db`.
- Em produção (PostgreSQL, quando configurado): roda `pg_dump` e salva um `.sql` em `apps/api/backups/`
  (precisa do `pg_dump` instalado na máquina/servidor).

Os arquivos de `apps/api/backups/` nunca entram no git (tem dado real de aluno) — guarde-os num lugar
seguro fora do repositório (outro disco, nuvem privada, etc.) e apague os antigos periodicamente.

**Restaurar um backup:**

1. Pare a API (`pnpm dev:api` ou o processo em produção).
2. **SQLite:** copie o arquivo de backup escolhido para `apps/api/prisma/dev.db`, substituindo o atual
   (faça uma cópia do `dev.db` atual antes, por segurança, caso precise voltar).
3. **PostgreSQL:** restaure o `.sql` com `psql "$DATABASE_URL" < apps/api/backups/backup-<data>.sql`
   (isso sobrescreve os dados atuais — confirme que é o banco certo antes de rodar).
4. Rode `pnpm --filter @cycle-club/api exec prisma migrate deploy` pra garantir que o schema do banco
   restaurado está na versão mais recente das migrations.
5. Suba a API de novo.

Recomendação: agende `pnpm backup` para rodar automaticamente todo dia (ex.: tarefa agendada do
Windows, ou um `cron` no servidor de produção).

## Logins de teste (após `pnpm seed`)

| Perfil | E-mail | Senha |
|---|---|---|
| Aluno | `pedro.teste@cycleclub.com.br` | `Aluno123!` |
| Professor | `ana.professora@cycleclub.com.br` | `Professor123!` |
| Gestão (admin) | `carla.admin@cycleclub.com.br` | `Admin123!` |
| Gestão (financeiro) | `bruno.financeiro@cycleclub.com.br` | `Financeiro123!` |

Os outros 5 professores e os 119 demais alunos usam a mesma senha padrão de aluno
(`Aluno123!`) ou `Professor123!`; veja `apps/api/prisma/seed.ts` para a lista completa.
O seed também garante alguns cenários específicos para testar: 3 alunos a uma aula de
completar 100 aulas (com reserva de hoje), 3 aniversariantes nesta semana, 5 alunos sumidos
há ~15 dias, 5 sumidos há ~30 dias e 5 alunos novatos (cadastro recente, poucas aulas).

Em desenvolvimento, o código de verificação (2FA) de qualquer login aparece na tela
"Caixa de e-mails (dev)" da gestão — não é necessário um servidor de e-mail real.

### Atalho: entrar sem digitar senha nem 2FA

Para testar mais rápido, coloque `DEV_SKIP_2FA=true` em `apps/api/.env` (só funciona junto com
`NODE_ENV=development` — fora disso o atalho não existe nem no back-end, de propósito). Com isso,
aparecem botões "Entrar como..." nas telas de login (aluno, professor e gestão), que pulam senha e
2FA e logam direto nas contas de teste acima. **Nunca ligue essa flag em produção** — mesmo que
alguém ligue por engano, a rota só responde com `NODE_ENV=development`, então em produção o 2FA
continua obrigatório de qualquer forma (teste automatizado garantindo isso em
`apps/api/src/modules/auth/dev-login.test.ts`).

## Estrutura do repositório

```
apps/
  api/      # Fastify + Prisma + Zod — toda a regra de negócio e as automações
  web/      # Next.js App Router + Tailwind — front funcional para os 3 perfis + público
packages/
  shared/   # tipos e schemas Zod usados pela API e pelo front
```

## Telas do front (`apps/web`)

- **Público, sem login:** página inicial (`/`) e aula experimental (`/experimental`).
- **Aluno** (`/aluno/login`): agenda e mapa da sala, loja/carrinho/checkout (Pix ou cartão), meus
  planos (com pedido de suspensão), histórico (com avaliação e `.ics`), estatísticas, conquistas,
  ranking, pontos, indique um amigo, avaliação física, treinos.
- **Professor** (`/professor/login`): minhas turmas, lista ao vivo com presença, pedido de ajuste
  de horário e de substituição, tema/playlist da aula, meu desempenho.
- **Gestão** (`/gestao/login`, admin ou financeiro): painel, os 10 relatórios (todos com exportação
  Excel), bikes, cupons, eventos especiais, aprovações, configurações, equipe, disparo de e-mail,
  auditoria e a área "Dev" (caixa de e-mails, simulador de webhooks, status dos jobs).

## Ligando o EVO real (`EVO_MODE=live`)

Hoje tudo roda em `EVO_MODE=mock` — nenhuma chamada de rede ao EVO acontece, e o `MockEvoClient`
usa o nosso próprio banco como se fosse o EVO. **Isso é o padrão e deve continuar sendo até o
Gustavo decidir ligar o modo `live` de propósito** — ver `EVO.md`/`EVO-CLIENTE.md` e
`PROGRESS-EVO.md` para o histórico completo dessa integração (testada com o EVO real de forma
controlada, só leitura, dentro de um orçamento pequeno de chamadas).

1. No painel do EVO, pegue o **DNS** (identificador da unidade) e a **chave secreta** da API. As
   credenciais do cliente já estão em `apps/api/.env` (nunca comitadas — confirme que `.env` segue
   no `.gitignore`).
2. Em `apps/api/.env`, troque:
   ```
   EVO_MODE=live
   ```
   (`EVO_DNS`/`EVO_SECRET_KEY`/`EVO_BASE_URL` já devem estar preenchidos.)
3. Reinicie a API (`pnpm dev:api`). A partir daí, `getEvoClient()` passa a devolver o
   `HttpEvoClient` (ver `apps/api/src/evo/index.ts`) — nenhum outro código muda, porque todo o
   resto do sistema só conhece a interface `EvoClient`.
4. **O plano do cliente é gratuito (100 chamadas/dia, 1.000/mês) e dividido com outras 3
   integrações.** Por isso:
   - `EVO_DAILY_LIMIT` (`.env`, padrão `30`) trava chamadas reais além desse número por dia
     (fuso de São Paulo) — acima do limite, a chamada nem chega a sair para a rede
     (`AppError.limiteExcedido`, 429). Ajuste esse número com cautela, sempre abaixo da cota real
     sobrando para esta integração.
   - Agenda e mapa da sala **não chamam o EVO a cada clique**: `apps/api/src/evo/cache.ts` guarda
     em memória por 15 min (`getSchedule`, `getSessionDetail`, `listUnavailableSpots`) e por 1 dia
     para catálogo (`listActivities`, `listMemberships`, `listEmployees`, `listServices`,
     `listMembers`). Só login, reserva, cancelamento, presença e compra vão direto ao EVO, sempre
     (nunca passam pelo cache). Reservar/cancelar invalida o cache da aula correspondente, para o
     mapa da sala não mostrar uma bike livre que já foi ocupada por outra pessoa.
   - Acompanhe o consumo em tempo real no menu "Dev" da gestão (só em `NODE_ENV=development`),
     seção "Chamadas ao EVO hoje".
5. **Confira os mapeamentos antes de confiar nos dados.** `apps/api/src/evo/mappers.ts` já foi
   testado contra o EVO real do cliente (14 chamadas, só leitura — ver Etapa 3 do
   `PROGRESS-EVO.md`) e 3 bugs reais de formato foram corrigidos (`mapEvoMembership`,
   `mapEvoEmployee`, `mapEvoScheduleSlot`). Ainda assim, **dados de aluno individual
   (`getMember`, reserva real) nunca foram testados** — não havia nenhum aluno/reserva real nos
   dados do cliente até agora. Ao ligar o modo `live`, teste esse fluxo com cuidado antes de
   confiar nele.
6. **`EvoClient.updateSchedule` não é suportado** (lança erro de propósito, dos dois lados) — o
   ajuste de horário pedido pelo professor continua 100% na nossa tabela `ScheduleAdjustment`,
   porque não há confirmação de que o EVO tenha um endpoint equivalente.
7. Registre o nosso endpoint de webhook no EVO (`POST /webhook` da API dele, apontando para
   `https://seu-dominio/webhooks/evo`) para receber eventos de reserva/venda/presença/cadastro em
   tempo real — veja `apps/api/src/modules/webhooks/webhook.service.ts`.
8. Cadastre o catálogo real (planos/pacotes) no EVO com os mesmos `idMembership` usados em
   `Product.evoMembershipId`, ou ajuste esse campo no banco para apontar para os ids reais do EVO
   — é por esse número que o checkout faz a ponte entre o nosso catálogo e o do EVO. **Hoje nenhum
   contrato real do EVO tem relação com Cycle/Spinning** — depende da cliente cadastrar isso lá
   primeiro (ver `PROGRESS-EVO.md`, Etapa 3).
9. Confirme em Configurações (gestão) o nome exato da atividade do EVO a filtrar
   (`evoAtividadeFiltro` — hoje não existe "Overall Cycle Club" no EVO real, a mais próxima é
   "Spinning") e, se quiser, a lista de contratos permitidos na loja (`evoContratosPermitidos`).

Com `EVO_MODE=mock`, use o simulador de webhooks (menu "Dev" da gestão, só em
`NODE_ENV=development`) para testar o fluxo de confirmação de pagamento Pix sem esperar o EVO.

## Ligando o e-mail real (`MAIL_MODE=resend`)

Hoje todo e-mail cai na "Caixa de e-mails (dev)" (menu "Dev" da gestão). Para enviar de verdade:

1. Crie uma conta em [resend.com](https://resend.com), valide um domínio de envio e gere uma
   **API key**.
2. Em `apps/api/.env`, preencha:
   ```
   MAIL_MODE=resend
   RESEND_API_KEY=sua-chave-aqui
   MAIL_FROM="Cycle Club <naoresponda@seudominio.com.br>"
   ```
3. Reinicie a API. `getMailer()` passa a devolver o `ResendMailer` (ver `apps/api/src/mailer/`) —
   nenhum outro código muda, porque todo o resto do sistema só conhece a interface `Mailer`.
4. Os textos de cada e-mail automático continuam editáveis pela gestão em Configurações → Textos
   dos e-mails, sem precisar tocar em código.

## O que ficou como TODO dependente do EVO real

- Nomes de campo exatos nos mapeamentos (`apps/api/src/evo/mappers.ts`) — melhor suposição possível
  sem acesso à documentação completa da API do EVO nesta rodada.
- Tokenização de cartão de crédito: no mock, a aprovação é simulada; no live, precisa seguir o
  fluxo de tokenização do gateway de pagamento do EVO (nunca guardar dado de cartão no nosso banco).
- Confirmar se o EVO expõe algum endpoint para "ajuste de horário de aula" — hoje a regra vive
  inteiramente na nossa tabela `ScheduleAdjustment` (ver `EvoClient.updateSchedule`).
- Conferir o formato real do payload dos webhooks do EVO (`POST /webhooks/evo`) — a seção `RESERVA`
  hoje só registra o evento, sem nenhuma ação, por falta desse payload de referência.
