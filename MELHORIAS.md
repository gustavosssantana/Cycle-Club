# MELHORIAS.md — Rodada grande de melhoria (deixar o projeto parrudo, rápido e leve)

> Rodar agora (OPCAO-B e SEGURANCA já concluídos). Anotar tudo em **`PROGRESS-MELHORIAS.md`** (crie), com checklist
> por fase, para poder retomar se o PC desligar. Commit ao fim de cada fase. Decisões tomadas sem perguntar vão para
> `DECISIONS.md`.
>
> Objetivo do Gustavo: pegar o que já está feito e deixar **melhor em tudo** — mais rápido, mais fluido, mais bonito e
> harmônico, arquitetura limpa, **zero botão fantasma**, **todas as funcionalidades pedidas funcionando** — mas **leve**
> (nada de bibliotecas pesadas nem animações caras). **Segurança fica por último**, como regressão final.

## Regras gerais
- Manter a identidade visual (cores, fontes, logo, tokens do `FRONTEND.md`/`design/`). Melhorar dentro dela.
- Não edite o `.env`; variáveis novas vão para o `.env.example` com aviso no terminal.
- **Nada de escrita no EVO real** (reserva, venda, cadastro etc.) sem autorização explícita do Gustavo. Use o mock.
- Nunca rode `next build` com o `next dev` ligado (regra antiga).
- Cada fase termina com `pnpm typecheck && pnpm lint && pnpm test` verdes.
- Nova dependência só se for pequena e justificada no `DECISIONS.md` (tamanho e motivo).

## Fase 0 — Linha de base (medir antes de mexer)
- Instale o **Playwright** como dependência de desenvolvimento local (`@playwright/test` + navegador Chromium) para
  conseguir **ver as telas de verdade** (na rodada anterior faltou automação de navegador).
- Crie `pnpm shots`: tira prints de **todas as rotas** de cada perfil em **390×844, 820×1180, 1180×820 e 1440×900**,
  salvando em `design/review/antes/`.
- Meça e anote: tamanho do JS por página (bundle analyzer do Next), tempo de carregamento das telas principais e
  tempo de resposta (p50/p95) dos 15 endpoints mais usados da API.

## Fase 1 — Arquitetura
- Revisar a organização de `apps/api`: módulos por domínio (rotas finas → serviços → acesso a dados), sem regra de
  negócio nas rotas, sem duplicação. Tipos e schemas compartilhados em `packages/shared`.
- Validação das variáveis de ambiente na inicialização (Zod), com mensagem clara do que falta.
- Padrão único de erro da API (código + mensagem em português), logs estruturados sem dados pessoais.
- Jobs agendados: idempotentes, com trava para não rodar duas vezes, e registro de execução.
- Banco: índices nas consultas frequentes (reservas por aula/aluno/data, créditos por aluno/vencimento, vendas por
  data), sem N+1, paginação em todas as listas grandes. Schema compatível com PostgreSQL para produção.
- Remover código morto, arquivos e dependências não usadas.

## Fase 2 — Desempenho e leveza
- Metas: telas do aluno com **menos de ~200 KB de JS (gzip)**; API com **p95 < 200 ms** nos endpoints principais
  (em dev local, com o seed).
- Front: usar Server Components onde der; **carregar gráficos (recharts) só nas telas que usam** (import dinâmico); nada
  de biblioteca de animação pesada; fontes otimizadas (`next/font`, só os pesos usados); imagens com `next/image`.
- Cache leve no front (sem biblioteca grande): reaproveitar dados entre telas, prefetch dos links principais, evitar
  pedidos repetidos.
- Cabeçalhos de cache corretos para arquivos estáticos.
- Registrar o antes/depois em `PROGRESS-MELHORIAS.md`.

## Fase 3 — Fluidez
- **Skeletons** em todo carregamento (nada de tela branca), **atualização otimista** em reservar/cancelar/marcar
  presença (a tela responde na hora e desfaz se der erro), feedback imediato em todo botão (estado "carregando").
- Transições curtas só com CSS (150–250 ms), respeitando `prefers-reduced-motion`. Zero "pulo" de layout.
- Toasts padronizados, mensagens de erro humanas em português, estados vazios bonitos.
- Funcionar bem em internet lenta (teste com throttling 3G no Playwright).

## Fase 4 — Visual mais bonito e harmônico
- Auditoria de espaçamentos (8/16/24/32), tamanhos de fonte, pesos, alinhamentos, ícones (tamanhos iguais), raios e
  sombras. Tudo vindo dos tokens.
- **Tablet de verdade** (820×1180 e 1180×820): o Gustavo vai apresentar num tablet. Layouts próprios para essa largura
  (nem esticar o celular, nem espremer o desktop).
- Comparar com as pranchas em `design/` e corrigir diferenças.
- Contraste e acessibilidade (foco visível, `aria-label` em botões só com ícone, alvos de toque ≥ 44 px).

## Fase 5 — Completo e sem botão fantasma
- Conferir item a item: `CLAUDE.md` (seção de funcionalidades), extras aprovados, regras da cliente (`EVO-CLIENTE.md`),
  arquitetura final (`OPCAO-B.md`). Para cada item: ✅ funciona pela tela / ❌ falta (implemente se estiver no escopo).
- **Teste automático anti-botão-fantasma** com Playwright: para cada perfil, percorre todas as rotas, clica em todo
  botão/link/aba/switch e falha se: nada acontece, aparece 404, aparece erro no console ou a API responde 5xx.
- Fluxos de ponta a ponta com Playwright (aluno compra → reserva bike → cancela → professor marca presença → gestão vê
  no financeiro e nos relatórios), rodando em `pnpm e2e`.

## Fase 6 — Site instalável (PWA leve)
- `manifest` com nome, cores e ícones da marca, instalável no celular/tablet, página "sem conexão" simples.
- **Sem** cache de dados da API no service worker (evita dado velho de reserva). Só arquivos estáticos.

## Fase 7 — Pendências deixadas pela rodada de segurança
1. **Migrações de dependências** (Fastify 4→5, Zod 3→4, Vitest 2→3+, Faker 9→10): **uma de cada vez**, lendo as
   mudanças incompatíveis, rodando tudo (testes + `pnpm e2e` + prints) depois de cada uma, um commit por migração. Se
   alguma ficar arriscada demais, registre o motivo e pule.
2. **Política de privacidade e termos de uso**: melhorar o rascunho em `packages/shared/src/legal.ts` com a estrutura
   que a LGPD pede (quem é o controlador, quais dados, para quê, base legal, com quem compartilha — EVO, gateway de
   pagamento, serviço de e-mail —, por quanto tempo guarda, direitos do titular e como exercer, contato do
   encarregado). Linguagem simples. Manter o aviso **"rascunho — revisar com advogado"** visível para a gestão.
3. **Cadastro criando o aluno no EVO**: o Gustavo vai adicionar a permissão "Cliente – Edição" ao token. Deixe o
   `HttpEvoClient` pronto para criar/vincular o cliente quando a permissão existir (detectando a falta de permissão pela
   resposta do EVO e mostrando aviso claro na gestão). **Não faça nenhuma criação real no EVO** sem autorização
   explícita do Gustavo no terminal.

## Fase 8 — Segurança (por último, regressão)
- Repassar rapidamente o checklist do `SEGURANCA.md` para garantir que nada das fases anteriores abriu brecha.
- `pnpm audit`, revisar cabeçalhos, rate limits, webhook com segredo, IDOR, XSS, segredos fora do código.

## Fase 9 — Fechamento
- `pnpm shots` de novo em `design/review/depois/` e um resumo antes × depois.
- Build com os servidores de dev parados, apagar `.next`, rodar `pnpm demo` e confirmar que abre no endereço da rede.
- No topo do `PROGRESS-MELHORIAS.md`, em português simples para o Gustavo: o que melhorou (com números: tamanho, tempo),
  o que foi corrigido, o que ficou pendente e por quê, e um roteiro de 10 minutos para conferir no tablet.
- Avise no terminal em uma frase.
