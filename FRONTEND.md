# Cycle Club — Rodada de front-end (aplicar o design)

Leia antes: `CLAUDE.md`, `PROGRESS.md` e `DECISIONS.md`. O back-end e o front funcional (`apps/web`) já estão prontos e testados. **Esta rodada é só visual e de experiência**: aplicar a identidade e os layouts aprovados no `apps/web`, sem quebrar nada que já funciona.

Esta sessão roda sozinha por horas. **Não pare para perguntar.** Dúvida = decisão razoável registrada em `DECISIONS.md` (seção "Front-end").

---

## 1. Material de design

O pacote está em:

`C:\Users\gusta\Documents\Codex\2026-12-08\voc-um-designer-de-produto-s\outputs`

Primeiro passo: **copie esse conteúdo para `design/` dentro deste projeto** (sem a pasta `.git` do protótipo), e faça commit. Depois trabalhe só a partir de `design/`.

O que tem lá:
- `cycle-club-guia-visual-v1.png`: guia visual aprovado.
- `cycle-club-pranchas/01..10-*.png`: 10 pranchas com as telas (olhe cada imagem antes de fazer a parte correspondente).
- `cycle-club-frontend/BRIEF-PARA-IMPLEMENTACAO.txt` e `LEIA-ME.txt`: regras do design. **Leia os dois inteiros.**
- `cycle-club-frontend/dist/`: protótipo em HTML/CSS/JS das 39 telas. `styles.css` tem os tokens e componentes. `app.js` e `admin.js` mostram a estrutura de cada tela.
- `cycle-club-frontend/dist/assets/`: **logo colorida e branca, fontes Montserrat (Regular/Bold) e Batsand, fotos**. Use esses arquivos originais. Nunca redesenhe a logo nem troque por texto.

Os arquivos oficiais da marca, enviados pela cliente, já estão em `design/marca/` neste projeto:
- `design/marca/Logo/logo.svg`: **a logo em vetor. Use esta versão como logo principal** em `apps/web/public/`, porque fica nítida em qualquer tamanho. Abra o SVG e confira as cores.
- `design/marca/Logo/Marca 1.png`, `Marca 2.png`, `Marca 3.png` e `4.png`: variações da logo com fundo transparente. Abra cada uma e use a versão clara sobre fundo escuro.
- `design/marca/Fontes/`: Montserrat Regular, Montserrat Bold e Batsand.
- `design/marca/Logo/Cycle club - Overall.pdf`: manual e apresentação da marca. **Confira as cores oficiais nele.** Se alguma cor diferir das do item 2.4, a do manual vale, e a diferença vai registrada em `DECISIONS.md`.

## 2. Regras de ouro

1. **Não mexer na API (`apps/api`) nem no `packages/shared`**, exceto o item 6. Toda tela continua usando os dados reais da API, como hoje.
2. **Não criar funcionalidade nova.** O protótipo simula tudo com localStorage: ignore essa parte, use só o visual e o layout dele. Se o protótipo mostra algo que a API não tem, não invente. Registre em `DECISIONS.md`.
3. **Nenhuma tela existente pode sumir** e nenhum botão pode ficar sem ação.
4. **Identidade (do BRIEF):**
   - Rosa `#FF0F6B` em ações e seleção; roxo `#1E0048` na marca; amarelo `#F7F42D` pontual.
   - Tema escuro: fundo `#09080E`, cards `#14111D` / `#1C1529`, bordas `#30243E`, texto `#FAF8FF`, apoio `#ADA4BC`, verde de status `#8CDDA6`, vermelho de apoio `#FF8E9B`.
   - Montserrat em toda a interface; Batsand só em chamadas curtas.
   - Botões com 48 px de altura e raio 12; cards com raio 16; espaçamentos 8/16/24/32.
   - Ícones de linha consistentes (`lucide-react`).
   - Status sempre com texto e ícone, nunca só cor.
5. **Responsivo:**
   - Aluno e professor: pensados primeiro para 390×844, com **navegação inferior** no celular. No computador, usam o espaço com 2 ou 3 colunas.
   - Gestão: pensada primeiro para 1440×900, com **menu lateral fixo**. No celular, o menu recolhe, as métricas empilham e as tabelas rolam na horizontal.
   - Nunca pode haver rolagem horizontal da página inteira.
6. **Ajuste pedido no back-end:** em `NODE_ENV=development`, além de gravar na caixa de e-mails, **imprima o código 2FA no terminal da API**. Assim dá para fazer o primeiro login na gestão.
7. **Acessibilidade:** foco visível, navegação por teclado, labels em todos os campos, contraste adequado, alvos de toque de 44 px ou mais.

## 3. Como fazer

1. Crie os tokens no Tailwind (`tailwind.config`) e em CSS variables, a partir de `design/cycle-club-frontend/dist/styles.css`. Configure as fontes locais com `next/font/local`, copiando os `.ttf` e as logos/fotos para `apps/web/public/`.
2. Refaça os componentes de `apps/web/components/ui/` no novo visual, mantendo a mesma API dos componentes, para que as páginas continuem funcionando. Crie os que faltarem, como pede o BRIEF: StatusBadge, Sidebar, BottomNav, ClassCard, BikeGrid, MetricCard, Chart (com `recharts`) e DataTable.
3. Refaça o `AppShell`: navegação inferior para aluno e professor, menu lateral para gestão, logo da marca.
4. Aplique o design tela por tela, na ordem das pranchas. Para cada prancha, **abra a imagem, leia a parte correspondente de `app.js`/`admin.js`** e ajuste as páginas do `apps/web` que fazem a mesma função.
   - O mapa da sala segue a prancha 02: exatamente 20 bikes em 4 fileiras de 5, com os estados livre, ocupada, em manutenção, a minha e favorita sugerida, cada um com aparência e legenda próprias.
   - Telas do `apps/web` que não aparecem no protótipo (ex.: esqueci a senha, área Dev, auditoria) recebem o mesmo visual.
5. Use as fotos da marca em destaques (página inicial, login, aula experimental, cards da loja), com moderação.

## 4. Como trabalhar

- Crie `PROGRESS-FRONT.md` com as fases abaixo e marque cada uma ao concluir.
- **Commit ao fim de cada fase.** Em cada fase, rode `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Só avance com tudo passando.
- Se for interrompido, leia `PROGRESS-FRONT.md` e `DECISIONS.md` e continue de onde parou.

### Fases
1. Copiar o design para `design/`, ler BRIEF, LEIA-ME, guia e pranchas. Ajuste do 2FA no terminal (item 6).
2. Tokens, fontes, assets e componentes base.
3. AppShell (BottomNav, Sidebar), página inicial, aula experimental, login, 2FA e esqueci a senha (prancha 01).
4. Aluno: início, agenda, mapa da sala e reservas (prancha 02).
5. Aluno: loja, checkout, planos e histórico (prancha 03).
6. Aluno: estatísticas, conquistas, ranking, pontos, indicação, avaliação física e treinos (prancha 04).
7. Professor completo (prancha 05).
8. Gestão: painel, lotação e mapa de uso da sala (prancha 06).
9. Gestão: financeiro, pagamentos, sumidos e funil (prancha 07).
10. Gestão: desempenho, modalidades, bikes, cupons e eventos (prancha 08).
11. Gestão: aprovações, disparo de e-mail, configurações, equipe, auditoria e Dev (prancha 09).
12. Revisão responsiva (prancha 10): conferir as telas em 390×844 e 1440×900 com Playwright, tirando prints em `design/review/` e corrigindo estouros, cortes e desalinhamentos. Build final e resumo no fim do `PROGRESS-FRONT.md`.
