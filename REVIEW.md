# REVIEW.md — Rodada de revisão e caça a bugs (Cycle Club)

> **Quando rodar:** só depois que TODAS as fases do `FRONTEND.md` estiverem concluídas no
> `PROGRESS-FRONT.md`. Se ainda houver fase pendente, termine-a antes e só então comece aqui.

## Objetivo

Esta rodada **não cria nada novo**. O objetivo é deixar o que já existe redondo: achar e corrigir
bugs visuais, bugs de front, bugs de back, botões fantasma, telas quebradas e funcionalidades
prometidas que não ficaram acessíveis. Trate a plataforma como se fosse ser entregue à cliente
amanhã e você fosse o QA mais chato do mundo.

## Regras

1. **Nada de funcionalidade nova.** Se algo prometido no `CLAUDE.md` não existe, registre como
   pendência; só implemente se for pequeno e claramente parte do escopo já combinado.
2. **Não mude o design system** (cores, fontes, tokens, componentes base). Bug visual se corrige
   respeitando o que está em `design/` e no `FRONTEND.md`.
3. **Não mexa no modo EVO** (`EVO_MODE` continua `mock`) e nunca coloque credenciais reais em arquivo.
4. **Nunca rode `next build` com o `next dev` ligado** (regra do PROGRESS-FRONT.md). Para o build,
   derrube os servidores de dev, rode o build, apague `apps/web/.next` e só então religue o dev.
5. Toda decisão tomada sem perguntar vai para `DECISIONS.md`.
6. Commits pequenos e frequentes, um por grupo de correções, com mensagem clara
   (`fix(aluno): ...`, `fix(api): ...`).
7. Acompanhe tudo em **`PROGRESS-REVIEW.md`** (crie o arquivo), atualizado a cada etapa, para que
   seja possível retomar se a sessão cair.

## Etapa 0 — Preparação

- `pnpm typecheck && pnpm lint && pnpm test` com tudo passando antes de começar. O que falhar é o
  primeiro bug da lista. Isso inclui o teste instável `checkout.service.test.ts` (colisão aleatória
  de `evoEmployeeId`): corrija-o para gerar ids sem colisão.
- Derrube os servidores de dev, rode `pnpm build` completo, apague `apps/web/.next` e suba `pnpm dev`.
- Se a semente estiver suja de testes anteriores, rode o seed de novo para começar de um estado
  conhecido.

## Etapa 1 — Inventário

Monte no `PROGRESS-REVIEW.md` uma tabela com **todas as rotas** do `apps/web/app` (público, aluno,
professor, gestão, dev) e, para cada uma, **todos os elementos clicáveis**: botões, links, abas,
chips, switches, ícones clicáveis, itens de menu e envios de formulário. Essa tabela é o checklist
das etapas 2 e 3. Nenhuma linha pode ficar sem resultado no final.

## Etapa 2 — Varredura de front (navegador)

Para **cada rota**, logado com o perfil certo, abra a página em **390×844** (aluno e professor) e
em **1440×900** (gestão). Confira também a outra largura para garantir que nada quebra.

### Funcionamento
- **Botão fantasma:** todo elemento clicável faz alguma coisa visível, como navegar, abrir modal,
  salvar com feedback ou mostrar erro. Clique em **todos**. Se não faz nada, é bug.
- Links levam para rotas que existem (zero 404 interno).
- Formulários validam, mostram erro em português perto do campo, desabilitam o botão durante o
  envio, mostram sucesso e atualizam a tela sem precisar de F5.
- Estados de **carregando**, **vazio** (sem dados) e **erro** (API fora ou 4xx/5xx) existem e estão
  no visual novo. Teste o estado de erro derrubando a API por um instante.
- **Console do navegador sem erros nem avisos de React** (keys, hidratação, imagens). Rede sem
  4xx/5xx inesperados.
- Voltar do navegador, recarregar a página no meio do fluxo e abrir a URL direto funcionam, com
  sessão persistida e redirecionamento para o login quando não há sessão.
- Um perfil não acessa a área de outro: aluno tentando `/gestao/...` é barrado no front **e** na API.

### Visual
- Nada vaza da tela, sem rolagem horizontal no celular, sem texto cortado ou sobreposto, sem
  conteúdo escondido atrás da navegação inferior (padding no final da página).
- Cores, fontes (Montserrat/Batsand), raios (botão 12, card 16), espaçamentos 8/16/24/32 e alturas
  de botão (48px) consistentes com o `design/`.
- Contraste legível e foco visível no teclado. Botões só com ícone têm `aria-label`.
- Modais e toasts sempre por cima (z-index e `isolate`), fecham com Esc e com clique fora, e não
  rolam a página de trás.
- Números, datas e dinheiro em pt-BR (`R$ 1.234,56`, `08/12/2026`, fuso de São Paulo).
- Ícones, logo e fotos carregam (nenhuma imagem quebrada).
- Telas comparadas lado a lado com as pranchas em `design/`. Diferenças grandes e sem motivo
  registrado são bug.

## Etapa 3 — Fluxos ponta a ponta entre perfis

Execute de verdade, pelo navegador, e confira que o efeito aparece **nos outros perfis**:

1. Aula experimental pública → lead aparece na gestão.
2. Aluno compra pacote (Pix e cartão no mock) → simulador de webhook confirma o Pix → créditos
   aparecem → financeiro vê a venda e o faturamento do mês muda.
3. Aluno reserva bike → bike fica ocupada para outro aluno → professor vê o aluno na lista ao vivo
   → professor marca presença → histórico, estatísticas, conquistas e pontos do aluno atualizam.
4. Aluno cancela dentro e fora do prazo → crédito devolvido ou não, conforme a regra → bike liberada.
5. Lista de espera: aula cheia → aluno entra na espera → alguém cancela → próximo é promovido e
   recebe e-mail.
6. Professor pede ajuste de horário ou substituição → gestão aprova/recusa → agenda do aluno reflete.
7. Gestão põe bike em manutenção → mapa do aluno mostra bloqueada → reserva nela é impossível.
8. Cupom: criar, aplicar, expirar, limite de uso.
9. Evento especial: criar, vender, lotar.
10. Indicação: código do aluno A usado pelo aluno B → recompensa aplicada.
11. Ranking: aluno sai e volta do ranking.
12. Disparo de e-mail da gestão → aparece na caixa de e-mails dev.

**Casos de borda:** reservar sem crédito, reservar duas vezes a mesma aula, reservar duas aulas no
mesmo horário, aula que já começou, plano expirado, clique duplo rápido no "Pagar" e no "Reservar"
(nada duplicado), virada de dia e de mês, aluno sem nenhum dado (tudo vazio e bonito).

## Etapa 4 — Varredura de back

- Percorra **todos os endpoints** do Swagger (`/docs`). Para cada um, teste sem login (401), com o
  perfil errado (403), com payload inválido (400 com mensagem clara em português) e com o caminho
  feliz.
- Nenhum endpoint devolve dado de outro aluno (troque ids na URL para testar).
- Erros nunca vazam stack trace nem mensagem interna do Prisma para o cliente.
- **Automações e jobs:** dispare cada job manualmente pela área Dev (aniversário, aluno sumido 15 e
  30 dias, marco de 100 aulas, lembrete de aula, plano vencendo etc.) e confira o e-mail gerado
  (texto, nome, variáveis preenchidas, nada de `{{nome}}` cru) e que não dispara duas vezes.
- **Exportações Excel** dos 10 relatórios: abrem, têm cabeçalho em português, valores certos e
  batem com o que a tela mostra.
- Rate limit e bloqueio de tentativas de login funcionando.
- `DEV_SKIP_2FA` e os botões de acesso rápido: confirme com teste automatizado que **não funcionam
  com `NODE_ENV=production`** (2FA obrigatório e botões invisíveis).

## Etapa 5 — Conferência com o combinado

Releia o `CLAUDE.md` (funcionalidades) e o `FRONTEND.md` (telas) item por item. Para cada
funcionalidade, marque no `PROGRESS-REVIEW.md` uma das opções:

- ✅ existe e dá para chegar nela pela interface;
- ⚠️ existe na API, mas não tem caminho na tela;
- ❌ não existe.

Corrija os ⚠️, já que ligar uma tela a uma API pronta é bug e não feature nova. Os ❌ ficam
listados para o Gustavo decidir.

## Etapa 6 — Correção e segunda passada

- Registre cada bug no `PROGRESS-REVIEW.md` com: id, tela/endpoint, descrição, severidade
  (**crítico** = impede uso; **alto** = funcionalidade errada; **médio** = visual ou UX ruim;
  **baixo** = detalhe), status e commit.
- Corrija na ordem crítico → alto → médio → baixo.
- Depois de corrigir, **faça uma segunda passada completa** nas etapas 2 a 4 (correção pode quebrar
  outra coisa). Repita até não sobrar nenhum crítico nem alto.
- No fim, rode `pnpm typecheck && pnpm lint && pnpm test`, depois o build com os servidores de dev
  parados, apague o `.next` e religue o `pnpm dev`, deixando-o rodando.

## Etapa 7 — Relatório final

No topo do `PROGRESS-REVIEW.md`, escreva para o Gustavo, em português simples e sem jargão:

1. Quantos bugs foram achados e corrigidos, por severidade.
2. O que ficou pendente e por quê.
3. A lista das funcionalidades ❌ para ele decidir.
4. Um **roteiro de 15 minutos** para ele mesmo testar clicando: quais botões de acesso rápido usar
   e o que conferir em cada perfil.

Depois disso, avise no terminal em uma frase que a revisão acabou e que o site está no ar em
http://localhost:3000.
