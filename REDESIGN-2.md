# REDESIGN-2.md — Segunda passada: chegar no nível das referências

> Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do `CLAUDE.md`. Branch `redesign-2` a partir da `master`; merge só com tudo
> verde. Relatório em `PROGRESS-REDESIGN-2.md`. **Compare cada tela lado a lado com `design/referencia-v2/`** e só
> marque como feita quando a captura estiver no mesmo nível ou melhor. A primeira passada ficou só no "título
> pincelado + cascata"; o layout continuou o antigo. Desta vez é para **mudar o layout**, não só a pele.

## O que ficou abaixo das referências (corrigir tudo)
1. **Fundo das telas de entrada (login, cadastro, home)**: faltam as **pinceladas magenta** grandes nos cantos e a
   **bike em neon** desfocada ao fundo (referências 01, 04 e 05). No cadastro desktop a foto é um **haltere de
   musculação** e não combina com o studio de bike: troque pela composição de bike em neon (SVG/CSS) até a Flávia
   mandar fotos reais. O título "SINTA A ENERGIA..." sobre a foto está semitransparente e ilegível: corrija o contraste.
2. **Títulos pequenos**: na referência os títulos pincelados são grandes e dominam o topo ("BORA PEDALAR?",
   "ESCOLHER BIKE", "MINHAS RESERVAS"). Hoje "Agenda", "Bike" e "Painel" estão do tamanho de um subtítulo. Aumente
   (celular ~40–48px, desktop ~56–64px) e use frases de efeito como nas referências.
3. **Mapa de bikes pequeno demais**: os círculos estão com ~26px e o toque fica difícil. Na referência eles são grandes
   e ocupam a largura toda. Em 390px use círculos de ~36px com área de toque de 44px; no desktop, círculos de ~48–56px.
   Palco do professor como na referência (trapézio roxo "PROFESSOR" com a bike e os raios amarelos).
   "Sua bike: **18**" com o número grande em magenta e as faíscas; botão "Confirmar reserva" largo, em largura total.
   No desktop, painel lateral "Sua bike" (referência 06).
4. **Agenda**: continua com os cartões antigos (grandes, com botão de contorno). Refaça como na referência 02:
   - linhas compactas com horário grande à esquerda, nome da aula, professor e 45 min;
   - vagas livres com ícone amarelo e botão magenta preenchido "Escolher vaga";
   - "Lotada" mostra "Entrar na lista de espera";
   - no desktop, barra lateral do aluno (Agenda, Reservas, Créditos, Planos, Perfil) e saudação "Olá, {nome}.";
   - a aula precisa ter um **nome** ("Power Ride", "Energia da manhã"…): use o nome que vem do EVO/cadastro e,
     no demo, nomes como esses.
   - Os filtros "HIIT / Bootcamp / Gym" e o rodapé "Bike indoor, HIIT, Bootcamp e Gym" saem: o studio é **indoor
     cycling**. Rodapé: só "Cycle Club Overall · dentro da Overall Sports — Butantã, São Paulo".
5. **Painel de gestão** está bem mais pobre que a referência 09. Adicione:
   - KPIs com ícones (reservas, aulas hoje, ocupação % com "x/y", recebido hoje);
   - "Ocupação das aulas de hoje" com barras;
   - bloco "Financeiro" (recebido no mês, a receber, inadimplência %);
   - gráfico "Receita – últimos 7 dias" com área em degradê magenta e total;
   - "Transações recentes" com pílulas Pago e Pendente;
   - botões "Exportar relatório" e "Nova aula".
   Os dados do demo devem deixar esse painel cheio e realista (a ocupação de hoje não pode aparecer 0%).
   Gráfico em SVG próprio, leve (sem biblioteca pesada).
6. **Minhas reservas e Créditos**: faça como nas referências 07 e 08:
   - abas Próximas/Histórico com indicador deslizante;
   - cartões com ícone de bike, data, hora, duração, professor e número da bike, e os botões "Ver reserva" e
     "Cancelar reserva";
   - "TOTAL DISPONÍVEL 9 AULAS" em destaque;
   - pacotes com barra de progresso e "Válido até";
   - alerta amarelo de vencimento e histórico com -1/+10.
   (Pode criar essas telas com abas usando as rotas existentes por baixo; não precisa apagar nada.)
7. **Professor (tablet)**: deixe como a referência 09:
   - lista com número da bike + nome + checkbox Presente/Pendente;
   - card "Resumo da turma" (reservados/18, presentes, pendentes);
   - botão "SALVAR PRESENÇA" largo.
   Hoje, sem alunos, só aparece um aviso vazio: o demo precisa ter uma aula com alunos reservados para isso aparecer.
8. **Cadastro**: o campo de data mostra "mm/dd/yyyy" em inglês. Use o formato dd/mm/aaaa. O botão "Criar conta"
   desabilitado está quase invisível: melhore o contraste. Inclua o switch "Estudante da Overall?" como na
   referência 04.
9. **Menu inferior cobrindo conteúdo**: nas capturas de página inteira, a barra inferior fica no meio da tela por cima
   dos cartões. Garanta espaço no fim da página (padding-bottom) para nenhum botão ficar escondido atrás dela.
10. **Animações**: mantenha as que já existem e confira se estão visíveis nas telas novas: bikes entrando em onda,
   estalo ao tocar, número da bike trocando, barras e gráfico se desenhando na gestão, contadores.

## Verificação
Igual ao `REDESIGN.md`:
- typecheck, lint, test e e2e (todos verdes);
- `pnpm shots depois` em 5 larguras, **olhando cada captura ao lado da referência**;
- todas as páginas < 200 KB;
- `pnpm demo` funcionando;
- regravar os 3 vídeos de animação.

No topo do relatório, coloque uma tabela "tela × referência × ficou igual/melhor?" com a resposta honesta.

---

## PEDIDO EXTRA DO GUSTAVO (18/12) — prioridade máxima, junto com os itens acima
Palavras dele: "gostei, mas quero muito mais sofisticado, muito mais bonito… ainda tá com cara de amador, tem bastante
coisa que não combina… quero olhar e me **surpreender**… cara de projeto muito maior". Foco total no front-end agora.

### A. Auditoria de design antes de codar (anote em `PROGRESS-REDESIGN-2.md`)
Passe tela por tela nas capturas atuais e liste **o que não combina**. Itens a conferir:
- alinhamentos tortos;
- espaçamentos diferentes entre telas;
- tamanhos de fonte demais;
- botões de estilos diferentes para a mesma função;
- ícones de famílias misturadas;
- cartões com raios e bordas diferentes;
- contraste fraco;
- conteúdo grudado na esquerda no desktop.

Depois **corrija na raiz**: defina uma escala única e aplique no site inteiro.
- **Espaçamento**: 4/8/12/16/24/32/48/64.
- **Tipografia**: título pincelado, título de seção, corpo, legenda (no máximo 5 tamanhos).
- **Componentes**: 1 estilo de botão primário, 1 secundário, 1 fantasma.
- **Container**: largura máxima centralizada (~1200px) com margens consistentes.
- **Grade**: os blocos alinham entre si.

Tudo **centralizado e sincronizado**: no desktop nada solto num canto; colunas e cartões alinhados na mesma grade.

### B. Planos de fundo com gente pedalando (no site E dentro do sistema)
- Crie **ilustrações próprias em SVG** de ciclista pedalando numa bike indoor (silhueta estilizada, traço neon magenta e
  amarelo, com glow), sem foto de banco de imagens e sem pessoa real. Faça algumas variações:
  - ciclista de lado pedalando;
  - grupo de bikes em perspectiva (sala do studio);
  - close de roda/pedivela;
  - linhas de velocidade.
- Use como fundo, discreto e sem atrapalhar a leitura (opacidade baixa, desfoque, máscara em degradê):
  - em destaque: home, login, cadastro e tela de sucesso da reserva;
  - mais discreto: no cabeçalho da área do aluno, no topo da agenda, nos estados vazios, no painel do professor e no
    painel da gestão.
- Deixe pronto um jeito simples de trocar por fotos reais depois (pasta `apps/web/public/fundos/` + um componente
  `<FundoStudio variante=…>`). Se existirem imagens em `design/fundos/`, use-as (otimizadas em WebP, carregamento
  preguiçoso).

### C. Animações vivas (não só de entrada) — seja criativo
Além das animações de entrada, a página **parada** já tem que ter vida. No mínimo estas, todas leves (SVG/CSS,
`transform`/`opacity`), pausando quando a aba não está visível ou o elemento sai da tela, e desligando com "reduzir
movimento":
1. **Ciclista pedalando em loop** no topo da home/login: pernas e pedivela girando, rodas girando, leve balanço do corpo.
2. **Linhas de velocidade / rastros de luz** neon passando devagar no fundo das telas de entrada.
3. **Brilho neon "respirando"** nas pinceladas e na bike do fundo (pulso lento).
4. **Carregamento com roda de bike girando** (no lugar do spinner genérico) e skeletons com brilho.
5. **Estados vazios animados**: por exemplo, uma bike parada balançando de leve, "Nenhuma reserva ainda — bora pedalar?".
6. **Mapa de bikes vivo**: bikes livres com um brilho sutil passando de tempos em tempos; a do professor com os raios
   amarelos piscando; ao escolher, a roda da bike escolhida gira.
7. **Contador da pré-venda** com dígitos virando e uma barra de "vagas de fundador" enchendo.
8. **Painel da gestão**: linha do gráfico com um ponto pulsando no último dia; KPIs com microvariação ao atualizar.
9. **Botão principal** com um brilho que atravessa de tempos em tempos (shimmer) e uma leve reação ao passar o mouse.
10. **Detalhe surpresa**: invente pelo menos 2 microinterações próprias que combinem com ciclismo. Exemplos:
    - um velocímetro/odômetro que sobe nas estatísticas do aluno;
    - batimento cardíaco em linha neon no perfil;
    - confete em forma de raio ao bater uma conquista.
Registre no relatório a lista do que foi feito e grave **5 vídeos curtos** (não 3) em `design/review/animacoes/`
mostrando as animações paradas e as de interação.

### D. Desempenho continua sendo lei
Nenhuma página acima de 200 KB e nada de vídeo de fundo pesado. Ilustrações em SVG otimizado, animação sem travar o
celular (teste em 390px com CPU reduzida no Playwright, 4x de slowdown). Se algo pesar, simplifique.

### E. Critério de pronto
Só considere pronto quando, olhando as capturas de 390 e 1440 lado a lado com as referências, a resposta honesta for
"está mais sofisticado que a referência". Coloque essa tabela no topo do relatório.
