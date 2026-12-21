# EVO.md — Ligar o EVO real (Cycle Club / Overall)

> Rodar depois de `FRONTEND.md` e `REVIEW.md` (ambos concluídos). Anotar tudo em **`PROGRESS-EVO.md`**.

## Regras de segurança (obrigatórias)

- As credenciais reais já estão em `apps/api/.env` (`EVO_DNS` e `EVO_SECRET_KEY`). **Nunca** mostre a chave no
  terminal, em logs, commits ou outros arquivos. Confirme que `.env` está no `.gitignore`.
- **Proibido sem perguntar ao Gustavo:** criar reserva, venda, cancelamento, cadastro, voucher, prospect ou webhook no
  EVO real. O EVO é da academia inteira, com alunos de verdade.
- O plano da API do cliente é o **gratuito (100 chamadas/dia, 1.000/mês)**, **dividido com outras 3 integrações deles**.
  Não podemos estourar.
- `EVO_MODE=mock` continua sendo o padrão.

## Etapa 1 — Trava de chamadas (antes de qualquer chamada real)

- No `HttpEvoClient`, conte cada chamada ao EVO no banco (por dia, fuso de São Paulo) e **bloqueie** ao passar de
  `EVO_DAILY_LIMIT` (padrão **30**). Ao bloquear, registre em log e devolva erro claro. Adicione `EVO_DAILY_LIMIT` ao
  `.env.example` (não edite o `.env`, peça ao Gustavo se precisar).
- Mostre o contador do dia na área Dev da gestão.
- Teste automatizado garantindo que a trava funciona.

## Etapa 2 — Dados reais conferidos no painel do EVO (usar na integração)

- DNS da unidade: `overall`.
- O EVO é da **academia inteira** (musculação, natação, pilates etc.). A plataforma deve mostrar **somente** a atividade
  **"Overall Cycle Club"** (área "Overall Cycle Club"). Deixe o filtro **configurável** (nome/ID da atividade nas
  configurações), porque talvez "Spinning" e "RPM" (área "SPINNING", 17 vagas) entrem depois.
- A sala real tem **18 bikes, B1 a B18, em 2 fileiras de 9**, com "vaga personalizada" / mapa da sala no EVO. Ajuste o
  mapa padrão e o seed para esse layout (mantendo o mapa editável pela gestão).
- Professores de Cycle hoje: **Thaina** e **Allan**.
- Contratos ligados ao Cycle hoje: **"Cycle 1 Aula" (R$ 45)** e **"1 Crédito" (R$ 59)**. Outros pacotes serão
  cadastrados pela cliente. O catálogo do site deve vir do EVO, filtrado por uma **lista configurável** de contratos.
- Pagamento online no EVO: Pagar.me e Pix recorrente estão integrados.
- Permissões do token: agenda (consulta e edição), clientes (só consulta), colaboradores, configuração (consulta),
  contas a receber (consulta), contratos e contratos de clientes (consulta), entradas, oportunidades (consulta e
  edição), serviços, treinos, avaliação física, vendas (consulta e edição), voucher (consulta), webhooks. **Não tem**
  edição de clientes: se algum fluxo precisar, registre e avise.

## Etapa 3 — Testes só de leitura no EVO real

- Com `EVO_MODE=live` apenas nos testes manuais, faça **somente GET**: agenda/atividades da semana, vagas ocupadas de 1
  aula de Cycle, lista de contratos, professores e **1** cliente. Gaste no máximo ~15 chamadas.
- Compare o JSON real com `apps/api/src/evo/mappers.ts` e **corrija todos os `TODO` de campo**.
- Salve exemplos do JSON real em `apps/api/src/evo/__fixtures__/` **com dados pessoais trocados por falsos** (nome,
  CPF, e-mail, telefone, data de nascimento) e use nos testes dos mappers.

## Etapa 4 — Cache para economizar chamadas

- Guarde agenda, mapa/vagas, contratos e professores no nosso banco e atualize periodicamente (ex.: agenda a cada 15 min
  das 5h às 23h, contratos e professores 1x por dia).
- Abrir o site, ver a agenda ou ver o mapa **não** pode chamar o EVO toda vez. Só **login, reserva, cancelamento e
  compra** vão direto ao EVO (e, na reserva, confirme a vaga no EVO antes de gravar).
- Crie um interruptor claro (`EVO_MODE`) e documente no README como ligar/desligar.

## Etapa 5 — Atalho de testes (pendente da rodada anterior)

- `DEV_SKIP_2FA=true` + 4 botões "Entrar como Aluno / Professor / Gestão / Financeiro" na tela de login, **só quando
  `NODE_ENV=development`**. Em produção: botões invisíveis e 2FA obrigatório, com teste automatizado garantindo isso.

## Etapa 6 — Relatório em `PROGRESS-EVO.md`

Em português simples, para o Gustavo:
1. O que bateu e o que não bateu entre o EVO real e o nosso sistema.
2. Quantas chamadas foram usadas no total.
3. Estimativa de chamadas por dia com o cache, para ~120 alunos, e quanto isso custaria no plano PRO
   (R$ 39,90/mês + R$ 2,72 a cada 100 chamadas das 6h às 23h59, R$ 1,36 de madrugada).
4. O que depende da cliente (grade completa, pacotes, preços).

Depois `pnpm typecheck && pnpm lint && pnpm test`, commit, deixe `pnpm dev` rodando e avise no terminal em uma frase.
