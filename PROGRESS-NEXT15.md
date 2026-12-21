# PROGRESS-NEXT15.md — Migração Next.js 14 → 15

## [RESUMO PARA O GUSTAVO]

**Terminou, sim — e já está na `master`.** A versão segura do Next.js já é a versão que vai rodar
na demonstração de segunda.

- **O que mudou**: o Next.js saiu da versão 14.2.35 (com falhas de segurança críticas e sem
  correção disponível) para a **15.5.31** (a mais nova da linha 15, com todas as correções). O
  `eslint-config-next` subiu junto, para a mesma versão. **O React continua na mesma versão
  (18.3.1)** — não precisou subir, o Next 15 funciona com o React que já estava em uso, o que
  deixou a migração bem mais segura (menos coisa mudando ao mesmo tempo).
- **`pnpm audit` agora**: as 3 falhas críticas e 9 das 13 falhas graves que existiam no Next.js
  sumiram completamente (0 críticas e altas em Next/React). Sobraram só 7 avisos de nível
  moderado/baixo, todos de ferramentas que só rodam na hora de programar (nunca no site publicado)
  ou de dentro do `exceljs` sem risco real pro jeito que usamos — já tinham sido revisados e
  aceitos na Fase 8 do `MELHORIAS.md`, continuam os mesmos.
- **Bug real encontrado e corrigido**: o Next 15 passou a mostrar, por padrão, um indicadorzinho
  flutuante no canto inferior esquerdo da tela (modo de desenvolvimento) — e esse indicador ficava
  bem em cima do primeiro botão do menu de baixo no celular ("Início"). Como o `pnpm demo` roda
  nesse mesmo modo (é o que você usa pra apresentar), isso apareceria na demonstração de segunda.
  Desliguei essa novidade nas configurações — o visual voltou a ficar idêntico ao de antes.
- **Nada mais mudou de comportamento**: as telas de agenda, mapa de bikes, créditos e financeiro
  continuam buscando o dado certo a cada clique, sem guardar nada desatualizado — o jeito como o
  site busca dado nem usa as partes do Next.js que mudaram nesta versão (o site inteiro já foi
  construído do lado do navegador, puxando tudo da nossa própria API — por isso essa parte
  "assustadora" da migração, que preocupava mais, nem chegou a encostar no nosso código).
- Comparei visualmente as capturas de tela de antes e depois da migração (celular, tablet deitado
  e em pé, desktop) — fora do indicador já corrigido acima, tudo idêntico.
- O tamanho de cada página cresceu um pouco (a base comum subiu de 87,6 kB pra 103 kB — o próprio
  motor do Next.js 15 é um pouco maior) mas **nenhuma página passou de 147 kB**, bem abaixo do
  limite de 200 kB que a gente definiu lá na Fase 2.

**Pode usar a versão nova na demonstração de segunda sem medo.**

---

## Checklist

- [x] Confirmar `master`/branch base limpa e verde antes de começar
- [x] Criar branch `next15`
- [x] Rodar o codemod oficial e revisar cada mudança
- [x] Atualizar `next`, `react`, `react-dom`, `eslint-config-next`, tipos
- [x] Corrigir quebras (APIs assíncronas de request, cache)
- [x] Atenção especial: agenda/mapa de bikes/créditos/financeiro nunca com dado velho
- [x] `pnpm typecheck && pnpm lint && pnpm test`
- [x] `pnpm e2e` (57 testes)
- [x] `pnpm shots depois` + comparação visual
- [x] Build de produção + tamanho das páginas (< 200 KB)
- [x] `pnpm audit` sem falhas críticas/altas em Next/React
- [x] `pnpm demo` sobe e abre no endereço de rede
- [x] Merge `next15` → `master`

## Detalhes técnicos

- **`npx @next/codemod@latest upgrade 15.5.31 -y --skip-react-upgrade`**: identificou corretamente
  os codemods recomendados (`next-request-geo-ip`, `next-async-request-api`,
  `app-dir-runtime-config-experimental-edge`, `next-experimental-turbo-to-turbopack`,
  `next-lint-to-eslint-cli`) e já bumpou `next`/`@next/bundle-analyzer` no `package.json`, mas
  **falhou na etapa de instalar dependências** — o codemod roda `npm install` por padrão, e este
  projeto é um monorepo `pnpm` com `workspace:*` (protocolo que o `npm` não entende). Segui manual
  a partir daí: `pnpm install`, e apliquei o resto por conta própria.
- **APIs assíncronas de request (`cookies()`, `headers()`, `params`, `searchParams` em Server
  Components)**: checado com uma busca no código inteiro — **zero usos**. O app inteiro é renderizado
  no navegador (client components), com a sessão guardada num cookie lido pela API separada
  (Fastify), não pelo Next.js. Essa é a mudança mais temida da migração e simplesmente não existe
  no nosso código.
- **Cache padrão de `fetch`**: também não se aplica — não há nenhum Route Handler (`route.ts`) nem
  `fetch()` do lado do servidor em nenhuma página; todo dado vem de `lib/api.ts` (fetch do
  navegador, com o cache leve próprio feito na Fase 2 do `MELHORIAS.md`, que já invalida tudo a
  cada mutação).
- **`next lint` continua funcionando** mesmo com o aviso de descontinuação (será removido só no
  Next.js 16) — decidi **não** migrar `apps/web` para ESLint 9 / config flat agora, pra não
  aumentar o escopo desta migração sem necessidade (o pedido era "mesmo comportamento"). Fica
  registrado aqui como próximo passo natural quando o projeto migrar pro Next 16.
- **1 aviso de lint novo e real**: `app/offline/page.tsx` usava `<a href="/">` em vez de
  `<Link>` — intencional (a página offline precisa funcionar mesmo se o roteador do Next ainda não
  hidratou), documentado com um `eslint-disable-next-line` explicando o motivo.
- **Bug real: indicador de dev tools do Next 15 cobrindo o menu inferior** — `devIndicators: false`
  no `next.config.mjs`. Achado comparando a screenshot "depois" nova contra a commitada antes da
  migração (não foi suposição — vi a imagem de verdade).
- **`--turbopack` no script `dev`** (adicionado pelo próprio codemod): mantido — é só uma opção de
  velocidade do servidor de desenvolvimento, sem efeito no build de produção nem no comportamento
  do site; os 57 testes de `pnpm e2e` rodaram com ele ligado, sem nenhuma diferença.

Decisões tomadas sem perguntar vão para `DECISIONS.md`.
