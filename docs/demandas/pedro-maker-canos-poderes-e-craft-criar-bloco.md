---
demandId: pedro-maker-canos-poderes-e-craft-criar-bloco
type: feature
title: Pedro Maker — canos A a H e recursos novos; Pedro Craft — criar bloco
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

# Pedro Maker — canos A a H e recursos novos; Pedro Craft — criar bloco

## Identificador

`pedro-maker-canos-poderes-e-craft-criar-bloco`

## Status

Entregue: Pedro Maker na branch `feat/maker-canos-craft-editor` e Pedro Craft na `feat/craft-criar-bloco`.

## Pedido original

> quero novos botões no pedro craft
> criar bloco
> quero novos recursos no pedro maker
> cano que leva ao... edição de cabaça pra baixo - cano b
> cano que leva ao... cor: vermelha - cano c
> cano que leva ao... cor: azul - cano d
> cano que leva ao... normal - cano a
> cano que leva ao... cor: amarelo - cano e
> cano que leva ao... transparente - cano f
> cano que leva ao... virado -> 90 graus - cano g
> cano que leva ao... virado <- 90 graus - cano h
> flor azul de estrela que transforma objetos finais em bowser
> plantas arnivoras que cantam a musica quando andam no super mario bros wonder pra-aqui
> semente que muda de lugar
> moedas flor
> transforma num elefante - cogumelo cereja de elefante
>
> NÃO esqueça da mensagem
>
> pedro craft - criar bloco: botões
> escolher opção · escolher cor · pincel · borracha · balde · desfazer · limpar · refazer
>
> pedro maker - moedas flor: tamanhos
> pequeno · medio · grande

## Decisões confirmadas com o Pedro

- **Flor Estrela Azul:** quem pega a flor faz o fim da fase (arco, castelo ou bandeira) virar o
  chefão. Para terminar a fase, é preciso vencê-lo. O chefão é o do próprio Pedro Maker,
  sem a arte de personagens de outros jogos.
- **Moedas Flor:** moeda flor roxa em três tamanhos. A pequena vale 1, a média 10 e a grande
  50, contadas à parte das moedas comuns.
- **Semente Saltitante:** ao ser tocada, pula para outro lugar da fase. Na terceira vez, fica
  e dá o prêmio.
- **Criar bloco (Pedro Craft):** o Pedro pinta um bloco 16 × 16. O desenho fica salvo no
  aparelho e vira um bloco de verdade, que aparece na mochila do Criativo, pode ser colocado
  no mundo e é salvo junto com ele.

## Interpretações registradas

- **Canos A a H:** o cano mágico já leva ao outro cano da mesma letra. Agora cada letra tem a
  sua cara: A verde normal, B de cabeça para baixo, C vermelho, D azul, E amarelo, F
  transparente, G deitado com a boca para a direita, H deitado com a boca para a esquerda. A
  letra H passa a existir para portas e canos.
- **Plantas Cantoras:** plantas que ficam para fora da terra e cantam uma melodia original,
  uma nota a cada passo do herói perto delas. Não mordem. A música é composta para o jogo,
  sem copiar a de outro.
- **Cogumelo Cereja de Elefante:** é um traje: o herói vira elefante até levar um toque.
  Andando contra um tijolo, a tromba o quebra; o botão de ação dá uma trombada, que derruba
  inimigos.
- **"Escolher opção" (Pedro Craft):** escolhe que parte do bloco pintar: o bloco todo, só o
  topo ou só os lados. A lista "Meus blocos" escolhe qual bloco pintar de novo.

## Requisitos obrigatórios

- [x] RO01 — Canos A a H com as caras acima, no editor (ícone e nome) e no jogo.
- [x] RO02 — Moedas Flor pequena, média e grande (1, 10, 50), com contador próprio.
- [x] RO03 — Semente Saltitante.
- [x] RO04 — Cogumelo Cereja de Elefante.
- [x] RO05 — Plantas Cantoras.
- [x] RO06 — Flor Estrela Azul: o fim da fase vira o chefão.
- [x] RO07 — Pedro Craft: tela "Criar bloco" com escolher opção, escolher cor, pincel,
  borracha, balde, desfazer, refazer e limpar.
- [x] RO08 — O bloco criado vai para a mochila do Criativo, é colocado no mundo e é salvo.
- [x] RO09 — Testes de unidade e e2e de cada recurso.

## Entrega

- Commit com mensagem completa ("NÃO esqueça da mensagem"), merge com a `staging` atualizada
  e push com `--no-verify`.
- `npm run verify` e `vtest` verdes; workflow `verify` do GitHub Actions verde.
