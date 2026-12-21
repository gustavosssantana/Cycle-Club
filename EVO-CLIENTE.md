# EVO-CLIENTE.md — Respostas da cliente (Flávia), 11/12/2026

> Complementa o `EVO.md`. Onde houver conflito, **este arquivo vale**. Registre as decisões em `DECISIONS.md` e o
> andamento em `PROGRESS-EVO.md`. Nada aqui é funcionalidade nova grande: são ajustes de regra e configuração.

## 1. Grade de aulas
- As aulas que existem hoje no EVO são **só de teste**. A grade real ainda não foi definida.
- Não dependa de horários fixos: tudo vem do EVO (com o cache do `EVO.md`). Quando não houver aulas, mostre um estado
  vazio bonito ("Em breve a grade de aulas") em vez de erro.

## 2. Venda por créditos com validade
- O estúdio vende **créditos** (ex.: **10 créditos com validade de 90 dias**).
- Cada pacote tem **quantidade de créditos + validade em dias**. Os valores **ainda não foram definidos**.
- Garanta que:
  - o aluno vê o saldo e a **data de vencimento** dos créditos ("seus 7 créditos vencem em 12/03");
  - a reserva usa primeiro os créditos que vencem antes;
  - crédito vencido não pode ser usado;
  - o e-mail de "créditos vencendo" (já existe) usa essa validade.
- Pacotes, quantidades, validade e preços vêm do EVO (contratos) ou ficam **configuráveis na gestão**. Nada fixo no
  código. Use valores de exemplo só no seed/mock.

## 3. Mapa da sala
- **18 bikes para alunos (B1 a B18)** + **1 bike do professor (a 19ª)**.
- No mapa, mostre a **bike do professor** em destaque (ícone/rótulo "Professor"), **não reservável**, para o aluno se
  orientar. A gestão pode posicionar/mover a bike do professor no editor do mapa e escolher se ela aparece ou não.
- Ajuste o seed e o mock para esse layout.

## 4. Professores
- Hoje há poucos professores cadastrados e **outros vão entrar**. A lista vem do EVO (colaboradores) e da tela de
  Equipe. Nada fixo no código.

## 5. Regra de cancelamento
- Padrão: o aluno pode cancelar **até 3 horas antes** da aula **sem perder o crédito**. Depois disso, perde o crédito.
- A cliente ainda vai confirmar: deixe o prazo **configurável na gestão** (padrão 3 h) e mostre a regra ao aluno na
  tela de reserva e no botão de cancelar ("Cancelando agora você recebe o crédito de volta" / "Faltam menos de 3 h: o
  crédito não será devolvido").

## 6. Custos aprovados pela cliente
- A cliente **aprovou** contratar o plano **EVO API PRO** quando o site for ao ar. Até lá, continua valendo a trava
  diária do `EVO.md` (plano gratuito, 100 chamadas/dia divididas com outras integrações).

## 7. E-mails: dividir com o EVO para economizar
O EVO já tem disparos automáticos próprios (CRM → Disparos Automáticos): boas-vindas, aniversário, aluno sem presença,
vencimento de contrato, lembrete antes do agendamento, pós-aula experimental. Para gastar pouco no envio de e-mail
(Resend gratuito = 100 e-mails/dia):
- Na gestão, cada e-mail automático do nosso sistema deve ter um **liga/desliga** individual (Configurações → E-mails).
  Não remova nenhum; só permita desligar.
- Os e-mails que **sempre** saem pelo nosso sistema: **código de login (2FA)**, **confirmação/cancelamento de reserva
  com o número da bike**, **lista de espera** e **marcos/conquistas**.
- No login, adicione **"Lembrar este aparelho por 30 dias"**: com essa opção marcada, o aparelho não pede código de
  novo nesse período (cookie seguro e assinado, httpOnly, revogável pela gestão e pelo próprio aluno em "sair de todos
  os aparelhos"). Teste automatizado incluído.
- Registre no `PROGRESS-EVO.md` uma estimativa de e-mails por dia com essas regras.
