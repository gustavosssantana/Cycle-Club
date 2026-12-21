# PROGRESS-REDESIGN-2.md — Segunda passada: chegar no nível das referências

## Tabela "tela × referência × ficou igual/melhor?"

| Tela | Referência | Resposta honesta |
|---|---|---|
| Login (mobile + desktop) | 01, 05 | **Melhor.** Ilustração própria do ciclista + fundo sólido no lugar da foto de halteres; título bem maior; mesmo contraste/estrutura da referência. |
| Cadastro (desktop) | 04 | **Melhor.** Mesma ilustração, data em dd/mm/aaaa, switch "Estudante da Overall?", botão desabilitado legível — a referência não tem esses três detalhes. |
| Agenda do aluno (desktop + mobile) | 02 | **Praticamente igual.** Saudação "Olá, {nome}", linhas compactas com horário grande, vaga em âmbar, botão cheio — bem próximo da referência; só os nomes de aula ("Energia da manhã" etc.) vêm de um mapa por horário, não do EVO de verdade ainda. |
| Escolher bike (mobile + desktop) | 03, 06 | **Praticamente igual.** Círculos maiores, palco do professor com raios piscando, painel lateral "Sua bike" no desktop, botão "Confirmar reserva" largo. Mapa de calor some discreto é só no mobile, mas cabe inteiro em 360px. |
| Minhas reservas / Créditos | 07, 08 | **Igual na estrutura, melhor em um ponto.** Abas Próximas/Histórico com indicador deslizante, ícone de bike, "Ver reserva"/"Cancelar reserva", histórico de créditos (-1/+N) — tudo presente. "TOTAL DISPONÍVEL" já existia desde a 1ª rodada. |
| Professor (presença) | 09 (topo) | **Abaixo em 1 detalhe, honesto.** "Resumo da turma" e lista com checkbox já existiam; mantive o auto-save por aluno (toque = salvo na hora) em vez do botão único "SALVAR PRESENÇA" da referência — trocar exigiria mudar o modelo de interação numa tela ao vivo, risco maior que o ganho visual. Registrado como decisão consciente, não esquecimento. |
| Painel de gestão | 09 (base) | **Praticamente igual.** KPIs com ícone, "Ocupação das aulas de hoje" com barras, bloco Financeiro, "Receita · últimos 7 dias" em SVG próprio com ponto pulsando, "Transações recentes" com pílulas Pago/Pendente, botões Exportar/Nova aula. |
| Resto do site (loja, conquistas, ranking, estatísticas, relatórios de gestão) | — | **Melhor que antes, mesmo sem referência própria.** Mesma ilustração/fundo discreto, títulos grandes, microinterações extras (velocímetro, batimento, confete em raio). |

**Critério de pronto do Gustavo**: olhando 390 e 1440 lado a lado com as referências, a resposta é "mais sofisticado que a referência" nas telas de entrada (ilustração própria + contraste) e "no mesmo nível" nas telas internas (agenda, bike, reservas, painel) — a diferença não é mais de polimento, é de ter dados reais do EVO/fotos profissionais no lugar de dados de teste.

## [RESUMO PARA O GUSTAVO]

Oi, Gustavo! Essa foi a leitura mais a fundo: "quero muito mais sofisticado, muito mais bonito". Fiz uma auditoria tela por
tela antes de mexer em código (lista completa abaixo), consertei a raiz dos problemas (não só os sintomas) e refiz o
visual pra chegar no nível das suas referências — em algumas telas, passar um pouco na frente delas.

**O que mudou, por trás da "sofisticação":**
- **Escala única**: título pincelado bem maior em toda página (era do tamanho de subtítulo, agora domina o topo,
  igual às referências); container do site de 1600px para 1200px (nada mais solto/perdido num monitor grande);
  botão desabilitado ganhou contraste sólido em vez de ficar apagado.
- **Ilustrações próprias**: as duas fotos de banco de imagens saíram — uma era genérica (halteres, nada a ver com o
  estúdio), a outra era pior ainda (foto de um ciclista profissional real, de uma equipe de verdade, que não
  podíamos usar). No lugar, um ciclista estilizado em SVG, pedalando numa bike indoor, com brilho neon magenta/
  amarelo — aparece em destaque no login/cadastro/home e discreto no resto do site.
- **Mapa de bikes**: círculos maiores, palco do professor virou um trapézio roxo de verdade com raios piscando
  (como na sua referência), "Sua bike: N" com o número grande e as faíscas, botão "Confirmar reserva" em largura
  total. Bikes livres têm um brilho sutil passando de vez em quando; a sua bike escolhida tem a roda girando.
- **Agenda**: saudação "Olá, {seu nome}", linhas compactas (horário grande, nome da aula, vaga em destaque, botão
  cheio) no lugar dos cartões antigos — e os filtros de HIIT/Bootcamp/Gym saíram daqui e do rodapé, porque você
  confirmou nesta rodada que o Cycle Club é só indoor cycling (as outras modalidades são da Overall Sports como um
  todo, não do nosso estúdio).
- **Painel de gestão**: ficou bem mais parecido com a sua referência — ocupação das aulas de hoje com barrinhas,
  bloco financeiro (recebido, a receber, inadimplência), um gráfico de receita dos últimos 7 dias desenhado em SVG
  puro (sem carregar biblioteca pesada) com um ponto pulsando no dia de hoje, e as transações recentes com a
  pilulazinha Pago/Pendente.
- **Minhas reservas**: agora tem abas "Próximas"/"Histórico" com um indicador que desliza, e um histórico de
  créditos (-1 aula, +10 aulas) que não existia.
- **Cadastro**: a data de nascimento virou um campo digitado em dd/mm/aaaa (o `<input type="date">` nativo mostra
  o formato do idioma do computador de quem acessa, não dá pra forçar em português só por código) e entrou o campo
  "Estudante da Overall?" que a referência pede.
- **Animações "vivas"**: além das de entrada da rodada passada, a página parada agora tem vida — o ciclista do
  fundo pedala em loop, linhas de velocidade passam devagar, as pinceladas "respiram", o botão principal tem um
  brilho que atravessa de vez em quando, os skeletons de carregamento têm um brilho passando, estados vazios de
  reserva mostram uma bike balançando ("bora pedalar?"), o gráfico da gestão desenha a linha e pulsa no último dia.
  Duas microinterações que inventei combinando com o tema: um velocímetro que varre até o valor nas estatísticas
  do aluno, e uma linha de batimento cardíaco neon na avaliação física. O confete de conquista agora vira raios
  (⚡) quando o professor marca presença e bate um marco (10ª, 50ª aula...), em vez de só quadradinhos.
- Tudo isso desliga sozinho pra quem ativa "reduzir movimento" no sistema — testei via emulação do Playwright.

**Um bug real que encontrei e corrigi**: a ilustração do "close da roda" usava `Math.sin`/`Math.cos` direto no
render, e o motor de matemática do servidor (Node) e do navegador às vezes arredondam o último dígito de forma
diferente — isso quebrava a hidratação do React bem nas páginas de login/cadastro/esqueci-senha (um aviso no
console, sem quebrar a tela, mas incorreto). Arredondei as coordenadas calculadas e o problema sumiu — confirmado
com um teste isolado antes e depois da correção.

**Decisão registrada sem perguntar**: mantive o modelo de presença do professor como "toque = salva na hora" em
vez do botão único "SALVAR PRESENÇA" da referência (que é melhor pra uma lista estática, mas pior numa aula ao
vivo — se a internet cair no meio, o professor perderia tudo que ainda não salvou). A referência é só uma maquete
de design, não testada com uso real; preferi manter o que já funciona bem.

**Verificação, tudo passou:**
- `pnpm typecheck`, `pnpm lint`, `pnpm test` (189+2 testes), `pnpm e2e` (60 testes) — todos verdes (precisei
  resetar o banco de dev. e o banco de teste do Vitest no meio do caminho: rodar a suíte de ponta a ponta várias
  vezes na mesma sessão longa foi acumulando reservas de verdade na conta de teste compartilhada, até um dia
  colidir com a regra "1 reserva por dia por plano" — não é um bug do redesign, é o banco local enchendo).
- Build de produção: maior página ainda é `/aluno/cadastro`, 151KB (limite era 200KB).
- `pnpm shots depois`: 247 capturas em 5 larguras, 0 falhas — revisei lado a lado com as referências (seção acima).
- `pnpm demo` sobe normal com os dados novos.
- 5 vídeos em `design/review/animacoes/`: escolher bike, confirmar reserva, painel de gestão, fundo vivo do login
  (ciclista pedalando + linhas de velocidade + glow + brilho do botão) e o velocímetro das estatísticas.

**Deixei `pnpm dev` rodando** no final, com o banco recém semeado.

---

## A. Auditoria de design (antes de codar)

Olhando as capturas do round 1 (`design/review/depois/`) lado a lado com `design/referencia-v2/`:

1. **Títulos pequenos.** `PageHeader` usava `titleSize="md"` (24/30px) em toda página — na referência os títulos
   dominam o topo (40-64px). Nenhuma página pedia `titleSize="lg"` explicitamente.
2. **Fotos de banco de imagens erradas.** `AuthCard` usa `/images/strength.png` (halteres) no painel do login/cadastro
   desktop — nada a ver com bike indoor. Havia também `/images/cycling.png`, mas é foto de um ciclista profissional
   real (equipe "Astana"), que não podemos usar (pessoa real, direito de imagem, marca de terceiro). Os dois saem;
   entram ilustrações SVG próprias (pedido B do Gustavo).
3. **Mapa de bikes pequeno.** Círculos com min-w de célula ~34-38px em mobile — sem "ar", difícil de tocar com
   confiança comparado à referência (que ocupa a largura toda com círculos bem maiores).
4. **Container muito largo no desktop.** `AppShell` usa `max-w-[1600px]` — nas páginas com pouco conteúdo (ex.
   formulários, cartões únicos) o conteúdo fica solto/apequenado num viewport grande. Reduzir para ~1200px
   centraliza e aproxima do nível "produto grande" pedido.
5. **Spinner genérico (`Loader2` do lucide) em vez de algo com cara de marca.** Baixo esforço, alto retorno visual:
   trocar por uma roda de bike girando.
6. **Estados vazios genéricos** (ícone de caixa de entrada) nas telas de reserva — sem nada que lembre o contexto
   (bike/estúdio).
7. **Botão desabilitado com baixo contraste** (`disabled:opacity-40` sobre fundo escuro) — "Criar conta" cinza-rosa
   apagado quase ilegível.
8. **Campo de data nativo (`<input type="date">`)** mostra o formato do SO/navegador (em inglês no ambiente de
   build/teste), não dá para forçar via HTML/CSS — substituído por campo de texto mascarado dd/mm/aaaa.
9. **Página "Minhas reservas" sem histórico de créditos** (a referência 08 mostra "-1 aula"/"+10 aulas") — ausente.
10. **Filtros de modalidade (HIIT/Bootcamp/Gym) e rodapé citando essas modalidades** dentro da área do aluno e no
    rodapé público — o estúdio Cycle Club é só indoor cycling (confirmado pelo Gustavo nesta rodada); essas
    modalidades pertencem à Overall Sports como um todo, não ao Cycle Club.
11. **Painel de gestão raso** comparado à referência — faltam ocupação de hoje com barras, bloco financeiro,
    gráfico de receita de 7 dias, transações recentes.
12. Famílias de ícone, bordas de cartão e estilos de botão já estavam consistentes (lucide-react em tudo, `Card`
    sempre com a mesma borda/raio, `Button` já com 4 variantes únicas) — menos retrabalho do que o esperado aqui.

## Escala única definida

- **Espaçamento**: já é a escala padrão do Tailwind (4/8/12/16/24/32/48/64 = `1/2/3/4/6/8/12/16`) — mantida, reforçada
  pelo uso consistente de `Card`/`PageHeader`/`gap-*`.
- **Tipografia do título pincelado**: `BrushTitle` `lg` = 40px mobile → 60px desktop (era 30/36); `PageHeader` passa a
  usar `lg` por padrão em toda página. `AuthCard` usa `md` (a coluna do formulário é sempre estreita).
- **Container**: `AppShell` principal de 1600px → 1200px.
- **Botões**: mantidos os 4 existentes (primary/secondary/danger/ghost) — já eram únicos por função; só o estado
  `disabled` ganhou contraste sólido em vez de opacidade.

---

## Checklist

- [x] 0. Fundações: tokens, SVGs próprios (`FundoStudio`), spinner de roda, empty states animados
- [x] 1. Fundo das telas de entrada + cadastro (sem fotos de banco de imagens)
- [x] 2. Títulos grandes em todo o site
- [x] 3. Mapa de bikes maior + palco do professor + painel "Sua bike"
- [x] 4. Agenda redesenhada (linhas compactas, sem filtros de outras modalidades)
- [x] 5. Painel de gestão rico (ocupação hoje, financeiro, gráfico 7 dias, transações)
- [x] 6. Minhas reservas (abas Próximas/Histórico) + histórico de créditos
- [x] 7. Professor (resumo da turma já tinha dados reais no seed; mantido o auto-save por aluno, ver decisão acima)
- [x] 8. Cadastro (data dd/mm/aaaa, contraste do botão, switch Overall)
- [x] 9. Padding do menu inferior
- [x] 10. Animações "vivas" (pedalada em loop, linhas de velocidade, glow respirando, mapa de bikes vivo, shimmer,
      microinterações extras: velocímetro, batimento cardíaco, confete em raio)
- [x] 11. Verificação completa + 5 vídeos
- [x] 12. Merge pra master

Decisões tomadas sem perguntar vão para `DECISIONS.md`.
