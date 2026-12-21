# OPCAO-B.md — Arquitetura final: nosso sistema é o estúdio, o EVO é cadastro + caixa

> Decisão do Gustavo (12/12/2026). Este arquivo **substitui** o que conflitar no `EVO.md` e no `EVO-CLIENTE.md`.
> Motivo: o plano EVO API PRO cobra **R$ 2,72 a cada 100 chamadas** (6h–23h59). Consultando o EVO o tempo todo,
> a estimativa chegou a R$ 270–415/mês. Regra desta arquitetura: **só vai ao EVO o essencial** (cadastro, venda,
> reserva e cancelamento); todo o resto é nosso. Meta: **~3.500 chamadas/mês com 200 alunos (~R$ 135/mês no PRO)**. Registre em `DECISIONS.md` e anote o andamento em `PROGRESS-EVO.md`.

## O que fica em cada lugar

| Assunto | Onde vive | Chamadas ao EVO |
|---|---|---|
| Login, senha, 2FA, sessões, "lembrar aparelho" | **Nosso sistema** | 0 |
| Cadastro do aluno | Nosso sistema **e** criado no EVO uma única vez | 1–2 por aluno, só no cadastro |
| Grade de aulas | **EVO** (a academia cadastra lá), copiada para o nosso banco **1x por dia** + botão "Atualizar grade" na gestão | ~1 por dia |
| Mapa da sala e vagas ocupadas | **Nosso banco** (não consultar o EVO para exibir o mapa) | 0 |
| **Reserva da bike** | Nosso sistema **e** registrada no EVO na hora (com o número da bike) | **1 por reserva** |
| **Cancelamento** | Nosso sistema **e** cancelada no EVO na hora | **1 por cancelamento** |
| Lista de espera | **Nosso sistema**; quando alguém é promovido, vira reserva (1 chamada) | 1 por promoção |
| Presença (professor marca) | **Nosso sistema** | 0 (sincronização opcional, desligada por padrão) |
| Créditos: saldo, validade, consumo por reserva, devolução no cancelamento | **Nosso sistema** | 0 |
| Venda dos pacotes de créditos (Pix / cartão) | **EVO** (venda + gateway Pagar.me/Pix do EVO) | ~3 por compra |
| Confirmação do pagamento | **EVO** → nosso sistema | 1 consulta por compra pendente, com intervalo crescente (ou webhook quando houver PRO) |
| Catálogo de pacotes e preços | EVO (contratos) **ou** gestão, configurável | 1 por dia (cache) |
| Aniversário, marcos, ranking, lembretes, relatórios, e-mails | **Nosso sistema** | 0 |

## Mapa sempre atualizado (sem consultar o EVO a cada visita)

- O que é copiado 1x por dia é só a **grade** (quais aulas existem). A **ocupação das bikes** vem do nosso banco, que
  é atualizado **na hora** a cada reserva/cancelamento feito pelo site, pela gestão ou pelo professor.
- **Recepção**: crie na gestão a opção "Reservar para um aluno" (escolhe aluno + aula + bike), para a equipe não precisar
  reservar Cycle direto no EVO.
- **Reservas feitas direto no EVO** (app do EVO ou recepção usando o EVO):
  1. Rede de segurança: o POST de reserva no EVO recusa bike ocupada → mostramos "Essa bike acabou de ser ocupada".
  2. Quando houver plano PRO: registrar o **webhook** de reservas/cancelamentos do EVO para atualizar o mapa na hora.
  3. Opção na gestão, **desligada por padrão**: "Conferir vagas no EVO ao abrir o mapa", no máximo 1 consulta por aula a
     cada 10 min e só quando alguém abre aquela aula. Mostre na tela a estimativa de chamadas/mês que isso gasta.

## Financeiro completo no nosso sistema

- Toda compra feita pelo site é gravada no nosso banco na confirmação do pagamento (0 chamadas extras): aparece na hora
  no financeiro da gestão (faturamento do mês, quem pagou, pacotes vendidos, previsão de receita).
- Vendas feitas **fora do site** (balcão/recepção direto no EVO): **sincronização 1x por dia, de madrugada** (tarifa mais
  barata), buscando as vendas/recebimentos do dia anterior no EVO (Vendas – Consulta / Contas a Receber – Consulta),
  com poucas chamadas paginadas. Marcar cada lançamento com a origem ("Site" ou "EVO/balcão") e não duplicar vendas que
  já vieram do site.
- Relatórios financeiros e exportação Excel passam a considerar as duas origens.
- Botão "Sincronizar financeiro agora" na gestão (só Admin/Financeiro), mostrando quantas chamadas gasta.

## O que mudar

1. **Login 100% local**: nada de `authenticateMember` no EVO no login do dia a dia. Senha com hash no nosso banco, 2FA por
   e-mail (Resend), bloqueio por tentativas (já existe).
   - **Aluno que já existe no EVO**: no primeiro acesso, faz cadastro no nosso site. Buscamos pelo CPF/e-mail no EVO
     (1 chamada) e **vinculamos** (`evoMemberId`) em vez de criar duplicado.
   - **"Esqueci a senha"**: local, por e-mail. Não usa o `resetPassword` do EVO.
2. **Cadastro cria no EVO**: ao concluir o cadastro (e-mail confirmado), cria o aluno no EVO uma vez, com nome, CPF,
   e-mail, telefone e data de nascimento. Descubra o endpoint certo da API do EVO para criar cliente. **Se o token atual
   não tiver a permissão necessária** (hoje ele tem "Cliente – Consulta", mas **não** "Cliente – Edição"), **pare e me
   avise no terminal** qual permissão falta. **Não** crie nada no EVO real durante os testes: use o mock e, no máximo,
   1 teste real **só com a minha autorização**.
3. **Agenda vinda do EVO, sem gastar**: a grade continua cadastrada no EVO pela academia. Copie para o nosso banco **1x
   por dia** (de madrugada, quando a chamada é mais barata) e quando a gestão clicar em "Atualizar grade". Exibir a
   agenda e o mapa **nunca** chama o EVO: usa o nosso banco.
4. **Reserva e cancelamento vão ao EVO, 1 chamada cada**: ao reservar, grave no nosso banco e registre no EVO na hora
   (`POST /api/v2/activities/booking` com o `slotNumber` da bike). Se o EVO recusar (bike já ocupada por alguém que
   reservou pelo app do EVO), desfaça a reserva local e mostre "Essa bike acabou de ser ocupada, escolha outra". Ao
   cancelar, cancele no EVO (1 chamada). **Não** consulte vagas no EVO antes de reservar: o próprio POST valida.
   Créditos são debitados/devolvidos no nosso banco, por ordem de vencimento (regra do `EVO-CLIENTE.md`). Lista de
   espera é local; só a promoção vira reserva no EVO.
5. **Venda no EVO**: o checkout continua criando a venda no EVO (contrato do pacote + Pix/cartão pelo gateway do EVO).
   Quando o pagamento confirma, **creditamos no nosso banco** a quantidade de créditos e a validade do pacote.
   Confirmação: consulta com intervalo crescente (ex.: 1, 3, 10, 30 min, até 24 h) por venda pendente, ou o webhook do
   EVO quando houver plano PRO. Nunca guardar dado de cartão.
6. **Catálogo**: pacotes e preços configuráveis na gestão, cada um apontando para o `idMembership` do EVO. Atualização
   do catálogo do EVO no máximo 1x por dia.
7. **Sincronização de presença com o EVO**: crie como opção **desligada por padrão** na gestão ("Enviar presenças ao
   EVO"). Se ligada, 1 envio por aula finalizada. Mostre na tela quantas chamadas isso gasta por mês.
8. **Contador e trava**: mantenha `EVO_DAILY_LIMIT` (30/dia). Na área Dev, mostre o contador do dia **e do mês**.
9. **Relatório**: em `PROGRESS-EVO.md`, refaça a estimativa com esta arquitetura (chamadas por mês com 30, 120 e 200
   alunos, e custo no plano gratuito e no PRO), em português simples.
10. **E-mails com 200 alunos**: a confirmação de reserva por e-mail passa a ser **desligada por padrão** (a confirmação
    aparece na tela, com botão "Adicionar ao calendário"). Ficam sempre ligados: código de login, cancelamento, lista de
    espera e confirmação de compra. Estime os e-mails/dia com 200 alunos no relatório.

## Não mexer

- Visual, telas e funcionalidades já prontas: só trocar de onde vêm os dados.
- `.env`: não edite. Se precisar de variável nova, coloque no `.env.example` e me avise.

Depois: `pnpm typecheck && pnpm lint && pnpm test`, commit, deixe `pnpm dev` rodando e avise no terminal em uma frase.
