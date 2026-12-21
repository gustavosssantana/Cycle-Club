# AGENTS.md — Instruções para agentes de código (Codex e outros) — Cycle Club

> Este projeto foi construído até aqui com o Claude Code. Este arquivo é a "passagem de bastão" para qualquer agente
> continuar o trabalho com segurança. **Leia tudo antes de mexer em qualquer coisa.**

## O que é o projeto
Plataforma do estúdio **Cycle Club** (bike indoor), da academia **Overall** (cliente: Flávia). Áreas: **aluno**
(cadastro, créditos com validade, agenda, mapa da sala com 18 bikes + bike do professor, reserva/cancelamento,
conquistas, ranking), **professor** (turmas, presença, tema/playlist) e **gestão** (painel, financeiro, relatórios com
Excel, equipe, cupons, eventos, automações, e-mails).

**Arquitetura final (ver `OPCAO-B.md`)**: o nosso sistema é o estúdio; o **EVO** (sistema da academia) é só **cadastro
+ caixa**. Login, agenda exibida, mapa, créditos, presença, relatórios e e-mails são nossos. Vão ao EVO apenas:
criação/vínculo do aluno, **venda dos pacotes**, **reserva e cancelamento** (1 chamada cada) e cópia da grade 1x por dia.
Motivo: o plano PRO da API do EVO cobra **R$ 2,72 a cada 100 chamadas**. **Não aumente o número de chamadas ao EVO.**

## Stack e comandos
- Monorepo **pnpm**: `apps/api` (Fastify + Prisma + Zod), `apps/web` (Next.js 14 App Router + Tailwind),
  `packages/shared` (tipos/schemas/legal).
- `pnpm dev` (API :3333 + site :3000) · `pnpm test` · `pnpm typecheck` · `pnpm lint` · `pnpm build`
- `pnpm seed` · `pnpm demo` (dados de exemplo + endereço na rede para tablet; **apaga o banco de dev**)
- `pnpm shots [antes|depois]` (prints Playwright em 390/820/1180/1440) · `pnpm perf` · `pnpm analyze` · `pnpm e2e`
  (se existir) · `pnpm backup`

## Leia antes de começar (nesta ordem)
1. `README.md` — como rodar.
2. `CLAUDE.md` — especificação original completa das funcionalidades.
3. `OPCAO-B.md` e `EVO-CLIENTE.md` — arquitetura final e regras da cliente (créditos com validade, cancelamento até
   3 h antes, 18 bikes + professor, etc.).
4. `DECISIONS.md` — decisões já tomadas (não desfaça sem motivo forte; registre se mudar).
5. `PROGRESS-MELHORIAS.md` — **onde o trabalho parou** (checklist por fase) e `MELHORIAS.md` (o que cada fase pede).
6. `PROGRESS-SEGURANCA.md` — achados de segurança já corrigidos (não reintroduza).

## Regras obrigatórias
- **Nunca edite `apps/api/.env`** nem mostre/copie o conteúdo dele (tem a chave real do EVO). Variável nova →
  `.env.example` + aviso.
- **Nenhuma escrita no EVO real** (reserva, venda, cadastro, cancelamento, webhook) sem o Gustavo autorizar
  explicitamente na conversa. Use `EVO_MODE=mock` para tudo. Respeite a trava `EVO_DAILY_LIMIT`.
- **Nunca rode `next build` com o `next dev` ligado** (corrompe `apps/web/.next`). Se acontecer: parar o dev, apagar
  `apps/web/.next`, subir de novo.
- **Não mude a identidade visual** (cores rosa #FF0F6B, roxo #1E0048, amarelo #F7F42D, fundo escuro, Montserrat/Batsand,
  tokens). Melhore dentro dela.
- **Leveza**: nada de biblioteca pesada nova; gráficos só com import dinâmico; telas do aluno < ~200 KB de JS.
- **Não reintroduza falhas** já corrigidas: webhook sem segredo, senha (hash) em respostas da API, corridas de
  crédito/cupom, XSS, IDOR, rate limit, cabeçalhos de segurança.
- Depois de cada etapa: `pnpm typecheck && pnpm lint && pnpm test` verdes, **commit pequeno** com mensagem clara, e
  atualização do arquivo de progresso. Assim dá para retomar se a sessão cair e para desfazer qualquer passo pelo git.
- **Um agente por vez** nesta pasta (não rode junto com o Claude Code).

## Próximas tarefas (em ordem)
1. **Terminar o `MELHORIAS.md`** a partir da primeira fase não marcada no `PROGRESS-MELHORIAS.md` (fluidez → visual e
   tablet → completo e sem botão fantasma com teste Playwright → PWA leve → migrações de dependências uma a uma →
   segurança como regressão → fechamento com prints antes × depois). Continue anotando no `PROGRESS-MELHORIAS.md`.
2. **Robustez extra** (anotar em `PROGRESS-ROBUSTEZ.md`):
   - cobertura de testes nos serviços críticos (créditos, reserva, cancelamento, checkout, confirmação de pagamento,
     jobs) — meta ≥ 80% nesses módulos;
   - testes e2e Playwright dos fluxos principais dos 3 perfis rodando em `pnpm e2e`;
   - comportamento quando o EVO está fora do ar ou lento (timeouts, novas tentativas com espera crescente, fila para
     reenviar reserva/cancelamento depois, aviso claro na tela, nada perdido);
   - preparação para produção: `docker-compose` (API + web + PostgreSQL) **ou** guia com PM2 + Nginx, HTTPS, migração
     testada em PostgreSQL, backup agendado, healthcheck, logs com rotação, e um `DEPLOY.md` passo a passo em português
     simples para instalar no servidor da cliente;
   - monitoramento simples (rota de saúde + alerta por e-mail se o site cair ou se a fila do EVO travar).
3. **Relatório final** no topo do arquivo de progresso, em português simples para o Gustavo: o que mudou, números
   antes × depois, o que ficou pendente e por quê.

## Execução contínua
Siga também a seção **"REGRAS DE EXECUÇÃO CONTÍNUA"** no fim do `CLAUDE.md`: nunca ficar esperando comando em segundo
plano, timeout de 15 min por comando, encerrar processo travado e seguir em frente, e emendar uma fase na outra sem
pedir confirmação.
