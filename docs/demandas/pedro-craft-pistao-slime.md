# Pedro Craft — pistão que puxa o slime com a alavanca

## Pedido do Pedro

> faz o pistão que desenhei puxar o slime com a alavanca - pedro craft

## Decisões confirmadas com o Pedro

- **"O pistão que desenhei" é pintado em Criar bloco.** O desenho fica só no aparelho, então o
  Criar bloco ganha a escolha **O que é: Bloco ou Pistão**. Escolhido Pistão, o desenho da
  criança vira um pistão de verdade, que funciona com a alavanca.

## Decisões de implementação

- **O braço sempre sobe.** O pistão estica uma casa para cima e não guarda direção. A criança
  coloca o bloco de slime em cima do pistão e vê na hora o slime subir e descer com a alavanca.
- **Ligado, estica; desligado, recolhe.** O pistão é uma peça `receiver` do circuito, como a
  porta e a lâmpada: obedece à alavanca encostada nele ou à linha que chega até ele.
- **Empurra só bloco simples, e só para o ar.** Baú, fornalha, porta, TNT, portal, peça de
  circuito, planta, água e outro pistão não se mexem. Sem ar em cima, com alguém no caminho ou
  no teto do mundo, o pistão não estica e não quebra nada.
- **Só o bloco de slime gruda.** Ao recolher, o braço puxa de volta o bloco de slime encostado
  na ponta. Outro bloco sobe com o braço e fica lá em cima.
- **O braço é um bloco próprio**, que não dá nada ao quebrar. Quebrar o braço recolhe o
  pistão; quebrar o pistão esticado leva o braço junto.
- **Bloco de slime e Pistão novos no jogo**, também para quem não pinta:
  - Os slimes de lama pequenos deixam de 1 a 2 bolas de slime.
  - Na mesa, 9 bolas de slime viram um bloco de slime.
  - Na mesa, 3 tábuas em cima, pedregulho dos lados, 1 barra de ferro no meio e 1 bola de slime
    embaixo viram um pistão.
- **Pistão pintado:** são dois blocos, o recolhido (vai para a mochila) e o esticado, os dois
  com o desenho da criança. Funcionam igual ao Pistão do jogo: mesmo braço, puxando o mesmo
  bloco de slime.
- **Blocos já pintados continuam iguais.** O campo novo (`kind`) é opcional no que está
  guardado no aparelho: sem ele, o bloco é o de construir. Não foi preciso trocar a versão.

## Critérios de aceite

- [x] Bloco de slime, bola de slime e Pistão no conteúdo, com receita e ajuda.
- [x] Alavanca ligada estica o braço e empurra o slime; desligada, puxa o slime de volta.
- [x] Pistão travado não estica e não quebra bloco nenhum.
- [x] Criar bloco: escolha "O que é" com Bloco e Pistão; o pistão pintado funciona no mundo.
- [x] Blocos pintados antes desta versão continuam sendo blocos de construir.
- [x] Ajuda: tópico "Pistão e slime" e o passo novo em "Criar bloco".
