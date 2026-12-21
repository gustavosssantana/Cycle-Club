# REDESIGN-4.md — O "tchan": cores oficiais, modo Dia/Noite, polimento nível Apple e diferenciais

> Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do `CLAUDE.md`. Se o `REDESIGN-3.md` não terminou, termine-o antes.
> Branch `redesign-4`, merge só com tudo verde. Relatório em `PROGRESS-REDESIGN-4.md` (resumo simples no topo).
> **Foco: área do aluno, do professor e a gestão (o sistema).**
> - **Não mexer** no layout do site de venda público (home/pré-venda): o Gustavo vai refazer. Lá, só aplique as cores
>   novas e o botão Dia/Noite.
> - **Não trocar** as ilustrações do ciclista: o Gustavo vai colocar imagens de fundo no lugar, aos poucos. Deixe os
>   pontos onde elas aparecem fáceis de trocar (componente `<FundoStudio>` + pasta `public/fundos/`).

Pedido do Gustavo, nas palavras dele: "está muito bom, mas falta o tchan… quero que a pessoa olhe e fale *oh my god*,
nível Apple… tá muito escuro… coisas não simétricas, desproporcionais… animação que não ficou massa… coloca
diferenciais pra eu apresentar pra Flávia".

## 1. Cores oficiais da marca (tiradas do manual `design/marca/Logo/Cycle club - Overall.pdf`)
| Cor | Hex | Uso |
|---|---|---|
| Magenta Cycle | `#EC0A67` | cor principal, botões, destaques |
| Amarelo Impacto | `#ECED16` | acentos, "impacto e ação", números, faíscas |
| Escuro Cycle | `#161420` | fundo do modo Noite (é um roxo-marinho, **mais claro** que o `#09080E` atual) |
| Branco / cinza claro | `#FFFFFF` / `#ECECEC` / `#D3D2D2` | textos, cartões claros, fundo do modo Dia |
| Degradê da marca | amarelo `#ECED16` → magenta `#EC0A67` | faixas de destaque, cartão de progresso, cabeçalhos, conquistas |

- Troque os tokens atuais (`#FF0F6B`, `#F7F42D`, `#09080E`…) pelas cores oficiais e derive os tons intermediários
  (cartão, borda, hover) a partir delas. Use **todas** as cores da marca em todas as telas, mesmo em pequenos detalhes;
  o degradê amarelo→magenta deve aparecer em pontos-chave (sem exagero).
- **Menos escuro**: o modo Noite é uma mescla, com fundo `#161420`, cartões um pouco mais claros, alguns elementos
  **brancos** (cartões de destaque, pílulas, chips de data selecionada, bordas claras), e contraste e respiro maiores.

## 2. Botão Dia / Noite
- Alternador elegante (sol/lua com transição animada), visível no topo da área do aluno, professor e gestão, e também
  no site público.
- **Noite** (padrão): a mescla escura descrita acima. **Dia**: fundo claro (`#FFFFFF`/`#ECECEC`), textos `#161420`,
  mesmas cores da marca. O amarelo sobre branco precisa de cuidado de contraste: no Dia use o amarelo como fundo de
  pílula/realce com texto escuro, nunca como texto sobre branco.
- Transição suave entre os modos (cores com 250 ms, sem piscar). A escolha fica salva no aparelho e, logado, no
  perfil. Sem "flash" do tema errado ao abrir a página.
- **Todas** as telas, gráficos, mapa de bikes, ilustrações, skeletons, e-mails de preview e estados vazios precisam
  ficar bonitos nos dois modos. Capturas dos dois modos em todas as larguras.

## 3. Olhar de dono (faça como se fosse o Gustavo apresentando para a cliente)
Antes de codar, passe **tela por tela** das áreas do aluno, professor e gestão nos dois modos. Anote no relatório o que
um designer exigente reprovaria:
- simetria;
- proporção (ícone grande demais, botão desproporcional, cartão alto com pouco conteúdo);
- alinhamento entre colunas;
- espaçamento irregular;
- hierarquia confusa;
- excesso de bordas;
- textos longos demais;
- números sem destaque;
- telas vazias sem graça.

Corrija tudo. Diretrizes de acabamento "nível Apple":
- muito respiro;
- grade de 8px;
- poucos tamanhos de fonte com peso bem escolhido;
- números grandes e limpos (tabular);
- cantos e sombras suaves e consistentes (uma escala só);
- bordas sutis ou nenhuma;
- vidro/blur discreto em barras fixas;
- ícones de uma família só, com o mesmo traço;
- botões com o mesmo tamanho em toda a área;
- foco de teclado bonito.

Nada torto, nada cortado, nada sobreposto, nada bugado.

## 4. Animações: menos e melhor
- **Mapa de bikes**: **remova** a animação da bike inteira girando ("redemoinho"). O Gustavo achou ruim. No lugar:
  só as **rodas** da bike giram (bike desenhada com duas rodas que rodam em volta do próprio eixo) quando o aluno
  escolhe a bike, mais um leve "acender" da bike. Refaça o mapa com um visual mais premium (palco do professor
  bonito, fileiras alinhadas, legenda limpa).
- Revise **todas** as animações: tire as bregas ou exageradas, deixe as sutis, rápidas e com propósito
  (curvas de aceleração suaves, 150–350 ms). Liste no relatório o que ficou, o que saiu e por quê.
- Continua valendo: só `transform`/`opacity`, pausa fora da tela, "reduzir movimento" desliga tudo.

## 5. Diferenciais para a apresentação (o "ela vai pirar")
Implemente estes, todos **sem gastar chamadas extras do EVO** (dados do nosso sistema):
1. **"Meu mês no Cycle"** (estilo retrospectiva): cartões que passam em sequência com as aulas do mês, km/minutos
   pedalados estimados, bike favorita, horário favorito, professor que mais pedalou junto e sequência de semanas.
   Botão para **gerar imagem pronta para o Stories do Instagram** (1080×1920, com a marca). Divulgação grátis para o
   studio.
2. **Carteirinha digital com QR code** do aluno, com o próximo horário reservado. Na recepção/tablet do professor,
   **check-in lendo o QR** marca a presença (opcional, além do toque manual).
3. **Adicionar ao calendário** (Google/Apple/Outlook via arquivo .ics) na confirmação da reserva.
4. **Modo Telão** (para a TV da sala): tela cheia com a próxima aula, contagem regressiva, mapa das bikes ao vivo
   com o primeiro nome de quem vai pedalar em cada bike, professor e tema/playlist da aula. Atualiza sozinho. Rota
   protegida para a gestão abrir na TV.
5. **Sequência semanal** (ofensiva): "3 semanas seguidas pedalando 🔥" no painel do aluno, com marco animado sutil.
6. **App instalável bonito**: ícone, tela de abertura e nome "Cycle Club" ao adicionar à tela inicial do celular
   (o PWA já existe; deixe o acabamento perfeito nos dois modos).

Coloque dados de demonstração para todos esses diferenciais aparecerem cheios no `pnpm demo`. No relatório, um
**roteiro de 5 minutos** para o Gustavo mostrar esses diferenciais na reunião, na ordem certa.

## 6. Verificação
- `pnpm typecheck && pnpm lint && pnpm test`, `pnpm e2e` (incluir troca de tema e os diferenciais).
- `pnpm shots depois` nos **dois modos** em 360/390/820/1180/1440. Olhe cada captura.
- Checagem automática de contraste (axe) nos dois modos, sem erro.
- Build com todas as páginas < 200 KB.
- `pnpm demo` funcionando.
- Grave vídeos curtos em `design/review/animacoes/`:
  - troca Dia/Noite;
  - escolher bike com as rodas girando;
  - "Meu mês no Cycle";
  - Modo Telão.
