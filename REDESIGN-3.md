# REDESIGN-3.md — Acabamento final (pontos que o Gustavo e o revisor viram nas capturas de 18/12)

> Siga as **REGRAS DE EXECUÇÃO CONTÍNUA** do `CLAUDE.md`. Branch `redesign-3`, merge só com tudo verde.
> Relatório em `PROGRESS-REDESIGN-3.md`. Confira **cada item olhando a captura**, antes e depois.

1. **Ciclista da home e do login**: hoje parece um boneco de palitinho em pé ao lado de uma roda, não uma pessoa
   pedalando numa bike indoor. Refaça a ilustração com qualidade de ilustrador:
   - **bike indoor de verdade**: quadro robusto, volante de inércia na frente, guidão e selim;
   - **ciclista com corpo com volume**, inclinado para frente, mãos no guidão e pés nos pedais;
   - traço neon magenta com glow e detalhes em amarelo;
   - pedivela e pernas girando em sincronia (pedalada real, círculo completo).

   Se não ficar bom em SVG feito à mão, desenhe com caminhos mais simples e elegantes (estilo silhueta sólida com
   contorno neon). Bonito e reconhecível vale mais que detalhado.
2. **Texto da home invisível**: o parágrafo abaixo de "SEU PRÓXIMO NÍVEL COMEÇA AQUI." está escuro sobre fundo
   escuro. Contraste mínimo de 4.5:1 em todo texto do site (verifique com uma checagem automática no Playwright, por
   exemplo axe-core, só em dev/teste).
3. **Agenda no desktop**: as linhas têm tudo grudado à esquerda e um vazio enorme à direita. Distribua a linha em
   colunas alinhadas e iguais em todas as linhas:
   - horário;
   - aula e professor;
   - vagas;
   - botão "Escolher vaga" encostado à direita.

   A faixa de dias e a lista precisam ter a mesma largura.
4. **Mapa de bikes no celular**: os círculos continuam pequenos. Em 390px use 9 colunas preenchendo a largura do cartão
   (círculo ~34–36px, área de toque 44px) e o palco do professor maior. Os ícones de bike dentro dos círculos podem sair
   no celular (deixe só o número grande), para ficar limpo como na referência 03.
5. **Dados do demo ainda com HIIT/Bootcamp/Gym**: a grade de hoje no painel da gestão mostra aulas de HIIT, Bootcamp e
   Gym, e o "Comparativo de modalidades" também. O studio é **só indoor cycling**. Troque o seed para aulas de bike
   com nomes ("Energia da manhã", "Giro Express", "Power Ride", "Rock Classics", "Night Cycle"), e esconda o
   comparativo de modalidades se só houver uma.
6. **Demo da gestão com cara de vazio**: ocupação de hoje em 2%, "Recebido hoje R$ 0,00" e gráfico de receita com um
   pico só. Ajuste o seed para um studio em funcionamento:
   - ocupação entre 60–90%;
   - receita todos os dias dos últimos 7 dias;
   - transações variadas (planos, pacotes, avulsas, alguma pendente);
   - inadimplência realista (~3–8%).

   O cartão Financeiro com espaço vazio grande: equilibre a altura (por exemplo, um mini-gráfico ou meta do mês).
7. **Barra lateral da gestão/aluno** termina no meio da tela (~900px) em páginas longas: deve ocupar a altura toda
   (fixa/sticky).
8. **Pré-venda**: o card "Aula avulsa" ficou sozinho numa linha. Organize os 3 cards em uma linha só (ou 2 + destaque
   para a Primeira experiência, que é a principal oferta). Destaque visual maior para "Primeira experiência — 2 aulas
   por R$ 39".
9. **Professor**: a referência tem o botão "SALVAR PRESENÇA". Mantenha o salvamento automático, mas mostre um
   indicador visível "Salvo ✓" a cada toque e um resumo fixo no rodapé, para o professor ter certeza de que salvou.
10. Rode tudo (typecheck, lint, test, e2e, shots nas 5 larguras, build < 200 KB) e regrave os 5 vídeos.
    No topo do relatório, **antes/depois** de cada item.
