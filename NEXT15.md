# NEXT15.md — Migração do Next.js 14 → 15 (segurança)

> Motivo: o `pnpm audit` mostrou falhas críticas públicas no Next.js 14.2.35 (incluindo execução de código no servidor
> em certas condições) que só têm correção a partir da versão 15. Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do
> `CLAUDE.md`. Anote tudo em **`PROGRESS-NEXT15.md`** (crie).

## Proteção da demonstração de segunda (obrigatório)
- **Faça tudo numa branch separada**: `git checkout -b next15` a partir da `main` atual, depois de confirmar que a `main`
  está com tudo commitado e passando (`pnpm typecheck && pnpm lint && pnpm test`).
- **Não mexa na `main`** até o final. Ela é a versão que o Gustavo vai apresentar se a migração não terminar.
- Só faça o merge na `main` quando **tudo** abaixo estiver verde. Se não der para terminar (limite do plano, problema
  sem solução), deixe a branch `next15` com o progresso anotado e volte para a `main` (`git checkout main`), deixando o
  projeto exatamente como estava.

## Passos
1. Leia o guia oficial de migração do Next.js 15 (mudanças incompatíveis: APIs de request assíncronas como `cookies()`,
   `headers()`, `params` e `searchParams`; mudanças de cache padrão de `fetch` e rotas; versão do React exigida).
2. Use o codemod oficial quando existir (`npx @next/codemod@latest upgrade` ou os codemods específicos) e revise cada
   alteração à mão.
3. Atualize `next`, `react`, `react-dom`, `eslint-config-next` e tipos para versões compatíveis e **sem falhas
   críticas/altas** no `pnpm audit`.
4. Corrija o que quebrar, mantendo exatamente o mesmo comportamento e visual. Atenção especial ao comportamento de cache:
   telas de agenda, mapa de bikes, créditos e financeiro **nunca** podem mostrar dado velho.
5. Verificação completa (com timeout, em primeiro plano):
   - `pnpm typecheck && pnpm lint && pnpm test`
   - `pnpm e2e` (os 57 testes, incluindo o anti-botão-fantasma e o fluxo completo)
   - `pnpm shots depois` e comparação visual com as capturas anteriores (390, 820, 1180, 1440)
   - build de produção com os servidores de dev parados e tamanho das páginas (não pode piorar a meta de < 200 KB)
   - `pnpm audit`: sem falhas críticas ou altas no Next/React
   - `pnpm demo` sobe e abre no endereço da rede
6. Tudo verde → merge da `next15` na `main`, commit, e deixe `pnpm dev` rodando.

## Relatório
No topo de `PROGRESS-NEXT15.md`, em português simples para o Gustavo: se terminou ou não, em qual branch está a versão
segura, o que mudou, o que o `pnpm audit` mostra agora e se a demonstração de segunda pode usar a versão nova.
