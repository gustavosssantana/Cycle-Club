# PLANOS.md — Tabela de preços oficial da Flávia + pré-venda

> Fazer **depois** do `NEXT15.md` terminar (na `main` se o merge aconteceu; se a migração não fechou, faça na `main`
> e anote). Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do `CLAUDE.md`. Relatório em **`PROGRESS-PLANOS.md`**.
> Fonte: tabela enviada pela Flávia em 17/12/2026 (inauguração **6/mar/2027**, pré-venda até **5/mar/2027**).
> Regras do EVO continuam: **nada de escrita no EVO real**; tudo em `EVO_MODE=mock` e testes.

## 0. Bug a corrigir primeiro
Na tela da aula do aluno (`aluno-agenda-sessao` nas capturas) aparece "· null – null · Professor(a) null" e o mapa das
bikes não aparece. Nenhuma tela pode mostrar `null`/`undefined`. Aula inexistente ou sem dados → estado vazio bonito
("Aula não encontrada" + voltar à agenda). Corrija também o script de capturas para abrir uma aula real com mapa.
Varra o front procurando outros `null`/`undefined`/`NaN` visíveis.

## 1. Planos (tudo configurável na gestão, nada fixo no código)
Criar/ajustar o catálogo com **3 fases de preço** (pré-venda até 05/03/2027, inauguração em março/2027, regular a partir
de abril/2027). O sistema mostra o preço da fase atual pela data; a gestão pode editar preços, datas das fases e o
**ID do contrato EVO** ligado a cada plano/fase (a venda continua no checkout do EVO, como no `OPCAO-B.md`).

| Código | Plano | Regra de crédito | Pré-venda | Inauguração | Regular |
|---|---|---|---|---|---|
| CC ADDON 4 | Aluno Overall + 4 aulas/mês (anual) | 4/mês, não acumula | +89 | +99 | +119 |
| CC ADDON 8 ★ | Aluno Overall + 8 aulas/mês (anual) | 8/mês, não acumula | +159 | +179 | +199 |
| CC ADDON ILIM | Aluno Overall + ilimitado (anual) | 1 aula/dia | +219 | +249 | +279 |
| CC COMBO 4 | Musculação + 4 aulas/mês (anual) | 4/mês, não acumula | 387 | 397 | 417 |
| CC COMBO 8 | Musculação + 8 aulas/mês (anual) | 8/mês, não acumula | 457 | 477 | 497 |
| CC COMBO ILIM ★ | Musculação + ilimitado (anual) | 1 aula/dia | 517 | 547 | 577 |
| CC STUDIO ANUAL | Só studio ilimitado (anual) | 1 aula/dia, 12 meses | 319 | 349 | 399 |
| CC STUDIO MENSAL | Só studio ilimitado sem fidelidade (só recorrente) | 1 aula/dia | — (não vende) | 399 | 449 |
| CC PACOTE 5 | 5 aulas | validade 45 dias | 199 | 225 | 245 |
| CC PACOTE 10 | 10 aulas | validade 90 dias | 349 | 390 | 420 |
| CC PACOTE 20 | 20 aulas | validade 180 dias | 599 | 680 | 720 |
| CC AVULSA | Aula avulsa (externo) | 1 aula | 49 | 49 | 54 |
| CC AVULSA ALUNO | Aula avulsa aluno Overall | 1 aula | 39 | 39 | 44 |
| CC EXPERIENCIA | Primeira experiência | 2 aulas, validade 30 dias, **1 por CPF** | 39 | 39 | 39 |

Valores: R$/mês nos planos, valor total nos pacotes/avulsas. Textos de pagamento exibidos nos cards (a cobrança é do EVO):
anuais em até 12x sem juros; recorrente mensal +R$ 15/mês nos anuais; pacotes 5 em até 2x, 10 em até 3x, 20 em até 5x;
mensal sem fidelidade só no recorrente; na pré-venda a cobrança do studio começa na inauguração.
Combo: "Aulas coletivas, pilates e natação não estão incluídos." As aulas comuns da Overall **não** entram no studio.

## 2. Regras de crédito e reserva
- Planos 4/8 aulas: créditos renovam a cada ciclo mensal e **não acumulam**.
- Ilimitados: **no máximo 1 reserva por dia**; mensagem clara se tentar a segunda.
- Pacotes: créditos com validade; consumir primeiro o que vence antes (regra já existente).
- Cancelamento até **3h antes** devolve o crédito; depois disso ou **no-show consome** o crédito.
- Add-on e Avulsa Aluno: só para quem é aluno Overall com contrato ativo. Verificar no EVO **uma vez** na hora da compra
  (consulta de contratos do cliente, conta no limite diário) e guardar o resultado; no mock, simular os dois casos.
- Primeira experiência: 1 por CPF (checar CPF em todas as contas, inclusive excluídas); bloquear com mensagem educada.
- Aula com **45 minutos** como padrão e o aviso "Chegue 15 min antes" na confirmação da reserva e no lembrete.
- Agenda: só aulas do studio. Antes de 06/03/2027 a agenda mostra estado de pré-venda ("Reservas abrem na inauguração,
  6 de março") em vez de lista vazia; a gestão pode mudar essa data.

## 3. Pré-venda (página pública)
- Faixa/seção de pré-venda na home: "Inauguração 6 de março de 2027", contagem regressiva, "menor preço do studio,
  travado por 12 meses nos planos anuais", tabela dos planos por grupo (Já sou aluno Overall / Combo / Só studio).
- **Limite de 60 planos ilimitados fundadores** na pré-venda: contador "restam X vagas de fundador" e bloqueio ao
  chegar a 60 (contar vendas do site e as do balcão que vêm na sincronização noturna). Valor 60 editável na gestão.
- **Galeria "Fotos do projeto"**: componente pronto, com upload pela gestão (imagens otimizadas, WebP, lazy load) e
  espaços de exemplo até a Flávia mandar as fotos reais. Não usar imagens de terceiros.
- Rodapé: "Cycle Club Overall · dentro da Overall Sports — Butantã, São Paulo".

## 4. Dados de demonstração e verificação
- `pnpm demo` e o seed com exatamente esses planos e preços da fase atual, alguns alunos em cada tipo de plano,
  contador de fundadores parcial e aulas de 45 min com mapa de 18 bikes + bike do professor.
- Testes: renovação mensal sem acúmulo, trava 1/dia, 1 experiência por CPF, cancelamento 3h, no-show, troca de fase de
  preço pela data, limite de 60 fundadores, add-on recusado para quem não é aluno Overall.
- `pnpm typecheck && pnpm lint && pnpm test`, `pnpm e2e` (incluir o fluxo de compra de plano e a pré-venda),
  `pnpm shots depois`, conferir que nenhuma tela mostra `null`.

## 5. Para o Gustavo (anotar no topo do PROGRESS-PLANOS.md, em português simples)
O que ficou pronto, o que depende da Flávia (fotos do projeto; cadastrar os planos no EVO com os nomes "CC ..." e marcar
"Permitir uso do contrato em integrações externas"; passar os IDs dos contratos) e como mostrar a pré-venda na
reunião de segunda.
