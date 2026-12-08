---
demandId: pedro-maker-semente-canos-agachar-colar
type: feature
title: Pedro Maker — semente que transforma, moeda flor, canos sem letra, moeda pequena, agachar e colar
priority: medium
branchPattern: feat
repositories:
  - path: Brothers-Labs/pedro-henrique
    role: frontend
    branchBase: staging
    prTarget: staging
allowPush: true
allowPullRequest: false
---

# Pedro Maker — semente que transforma, moeda flor, canos sem letra, moeda pequena, agachar e colar

## Identificador

`pedro-maker-semente-canos-agachar-colar`

## Status

Entregue em 2026-12-08 (branch `feat/maker-semente-agachar-colar`, a partir da `origin/staging`).
O Pedro pediu para ir à staging antes da demanda `pedro-paint-texto-setas-losango-trapezio`.

## Pedido original

> quero novas ideias no pedro maker
> faz a semente fazer algum lugar mudar pra outro
> faz as moedas flor fazerem diferente
> faz os canos em portais perderem letras do lado da palavra ``cano´´
> quero novos recursos no pedro maker
> moeda pequena
> quero novos botões no pedro maker
> (S ou a seta pra baixo) agaixar
> (ctrl + v) colar recurso
> (ctrl + shift + v) colar personagem
>
> não esqueça da mensagem
>
> pedro maker - moeda flor: quantidade coletar
> pequeno: 0,1
> medio: 1
> grande: 10

## Correção do Pedro (2026-12-07)

> não tira a palavra cano, só as letras de a até h do lado de cano!
>
> sim, o g e h tem de par em par de a a f
>
> (semente) no próximo do lado de ``minha fase´´ — confirmado: muda o lugar do lado do herói
>
> tem ctrl + c pra copiar tambem; com shift da pra copiar personagem; com nada da pra copiar recurso.

## Contexto

O Pedro Maker fica em `src/app/features/games/pedro-maker/`. As peças do editor estão em
`config/object-catalog.ts` (`EDITOR_PIECES`), os tipos em `models/level.model.ts`, os
desenhos dos ícones em `art/` e os modelos 3D em `engine/render/`.

Levantamento do código atual (branch `feat/pedro-harbor`):

- **Semente:** não existe peça nem poder chamado semente. É um recurso novo.
- **Moeda flor:** não existe peça com esse nome. Existem as moedas (comum, 10, 50, gigantes e
  multiplicadoras ×2 a ×9999), as flores de poder (Fogo, Gelo, Bolha), a flor de enfeite
  (`flower`) e a Flor Falante. A moeda flor é uma família nova, em três tamanhos.
- **Contador de moedas:** hoje é inteiro (`engine/simulation/game-simulation.ts`, que também
  dá uma vida a cada `LIVES.coinsPerLife`). A moeda flor pequena vale 0,1, então o contador
  passa a aceitar décimos. Guardar a conta em décimos inteiros (não em número quebrado) para
  não acumular erro de arredondamento, e mostrar com vírgula ("12,3").
- **Canos:** os canos mágicos ficam na aba **Portais** com os nomes `Cano A` a `Cano F`
  (`WARP_PIPE_PIECES`). Na aba **Blocos** existe também o `Cano` comum, sem letra.
- **Teclado do jogo:** `engine/input/player-input.ts` usa setas/A/D para andar e
  seta para cima/W/Espaço para pular. Ninguém usa S nem a seta para baixo. No modo de dois
  jogadores, `engine/input/partner-input.ts` tem as teclas do parceiro: conferir conflito.
- **Teclado do editor:** `pages/maker-editor/maker-editor-page.ts` (`onKeydown`) já tem
  Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z e Delete/Backspace. Não há copiar nem colar.

## Decisões de implementação (2026-12-08)

O levantamento acima foi feito na branch `feat/pedro-harbor`, antiga. Na `origin/staging`,
o commit `3c59668` já tinha criado a **Semente Saltitante**, as **Moedas Flor** (valendo 1, 10
e 50 num contador 🌸 à parte) e os **canos de A a H**, cada letra com a sua cara. Por isso a
demanda mudou o que já existia, em vez de criar peças repetidas:

- **Semente:** é a própria Semente Saltitante. Ela continua fugindo duas vezes; quando é
  pega, além das 10 moedas, transforma o chão ao redor (3 colunas para cada lado) pela roda
  terra → areia → gelo → pedra → madeira → arco-íris → terra (montanha do deserto vira terra).
  Cano, tábuas, nuvens e a ponte não mudam, porque o formato deles faz parte do caminho.
  Só o material muda; a colisão continua a mesma (todos são firmes). A roda fixa substitui a
  escolha do chão no editor: é mais simples, e pegar outra semente no mesmo lugar muda de novo.
- **Moeda Flor:** sai o contador 🌸; as três somam no contador de moedas (0,1, 1 e 10). Os
  décimos ficam guardados como inteiro (0 a 9), e o placar mostra "12,3". Continuam fora da
  meta das estrelas, do ímã e do multiplicador.
- **Canos:** os nomes viram "Cano normal", "Cano vermelho", "Cano virado para a direita"...
  A cara de cada par (cor ou posição) já diferencia os oito canos; a letra fica no par.
- **Agachar:** S ou seta para baixo (no modo em turma, S para o Jogador 1 e seta para baixo
  para o Jogador 2; no controle, o direcional para baixo) e o botão ⬇ na tela de toque. A
  caixa de colisão fica com 60% da altura, o desenho achata junto e o herói não anda enquanto
  a tecla estiver apertada. Debaixo de um teto baixo, ele segue agachado e anda para sair.
- **Copiar e colar:** Ctrl+C/Ctrl+V para recursos e Ctrl+Shift+C/Ctrl+Shift+V para
  personagens (aba Inimigos e a Flor Falante), cada um na sua gaveta. Copia a peça
  selecionada (ou a que está sob o mouse) e cola na célula sob o mouse. A ajuda fica no
  botão **⌨️ Atalhos**, ao lado de "Criar minha fase".

## Objetivo

Dar ao Pedro Maker uma semente que transforma o lugar, a moeda flor em três tamanhos
(0,1, 1 e 10), canos de portal só com o nome "Cano", o agachar no teclado e o colar no editor.

## Requisitos obrigatórios

- [ ] RO01 — **Semente**: peça nova no editor. Quando o herói pega a semente, o pedaço da
  fase **logo ao lado dele** muda para outro tipo de chão ou cenário (por exemplo, terra
  vira grama florida, ou areia vira água), com uma animação curta. O tipo de chão
  escolhido no editor é o padrão, e o tema da fase é a reserva. A mudança some quando a
  fase recomeça.
- [ ] RO02 — **Moeda flor**: família nova de moedas em forma de flor, na aba Itens ao lado
  das outras moedas, em três tamanhos, cada um somando ao contador:
  - **Moeda Flor Pequena** — 0,1 (é a "moeda pequena" do pedido);
  - **Moeda Flor Média** — 1;
  - **Moeda Flor Grande** — 10.
- [ ] RO03 — **Contador com décimos**: o contador de moedas mostra décimos com vírgula
  ("12,3"), guarda o valor em décimos inteiros e a vida extra continua saindo a cada
  `LIVES.coinsPerLife` moedas inteiras. Moedas antigas continuam valendo o mesmo.
- [ ] RO04 — **Canos na aba Portais**: tirar só as letras de A até H do lado da palavra.
  Todos os canos mágicos aparecem como **Cano**: a palavra fica, a letra sai. Como o nome
  não diferencia mais os pares, cada par ganha cor própria no ícone e no jogo, e o painel
  de propriedades mostra a cor do par, para continuar claro qual cano leva a qual. Entrar
  num cano leva ao outro do mesmo par, como hoje. Acrescentar os pares **G** e **H**,
  que funcionam par a par igual aos de A até F: ficam oito pares, cada um com a sua cor.
  Internamente o par continua identificado pela letra (`properties.pair`), para as fases
  salvas abrirem iguais; a letra só deixa de aparecer no nome.
- [ ] RO05 — **Agachar**: S ou seta para baixo agacha o herói enquanto a tecla estiver
  apertada (fica mais baixo, não anda correndo). Botão equivalente nos controles de toque.
- [ ] RO06 — **Ctrl+C / Ctrl+V — copiar e colar recurso**: no editor, Ctrl+C copia o
  recurso (bloco, item, cano etc.) da célula selecionada, com as propriedades dele, e
  Ctrl+V cola esse recurso na célula do ponteiro. A colagem entra no desfazer/refazer.
- [ ] RO07 — **Ctrl+Shift+C / Ctrl+Shift+V — copiar e colar personagem**: o mesmo, só
  que para personagens (inimigos e amigos). O personagem copiado e o recurso copiado ficam
  guardados separados: copiar um não apaga o outro. Colar sem nada copiado não faz nada e
  mostra um aviso curto. Peças únicas (início e portal) seguem a regra de hoje: colar move
  a que já existe.
- [ ] RO08 — Os atalhos não disparam quando o foco está num campo de texto (mesma regra do
  `onKeydown` atual) e aparecem na ajuda do editor em português correto.
- [ ] RO09 — Fases salvas antes continuam abrindo iguais (canos, moedas e peças antigas).
- [ ] RO10 — Testes de unidade das regras novas (semente, moedas, colar, agachar) e e2e
  cobrindo agachar, Ctrl+C/Ctrl+V e Ctrl+Shift+C/Ctrl+Shift+V.

## Pontos a confirmar

Nenhum. Todos foram respondidos pelo Pedro em 2026-12-07.

## Entrega

- Commit com mensagem completa ("não esqueça da mensagem"), merge com a `staging` atualizada
  e push com `--no-verify`.
- `npm run verify` e `vtest` verdes; workflow `verify` do GitHub Actions verde.
