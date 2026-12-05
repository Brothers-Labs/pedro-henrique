---
demandId: pedro-craft-notas-endless-music
type: feature
title: Pedro Craft — blocos das notas do Endless Music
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

# Pedro Craft — blocos das notas do Endless Music

## Identificador

`pedro-craft-notas-endless-music`

## Status

Em desenvolvimento na branch `feat/craft-notas-musicais`. O Pedro mandou a imagem do quadro
"Pedro Craft - Endless Music: As Notas" e pediu para seguir.

## Pedido original

> quero novos botões no pedro craft
> criar bloco
> blocos: notas do endless music
>
> NÃO esqueça da mensagem
>
> pedro craft - endless music: as notas
>
> eighth c · eighth d · eighth e · eighth f (> baixo e alto) · eighth g · eighth A · eighth b
> quarter c · quarter d · quarter e · quarter f (> baixo e alto) · quarter g · quarter A · quarter b
> half c · half d · half e · half f (> baixo e alto > normal, # & b) · half g · half A · half b
> whole c · whole d · whole e · whole f (> baixo e alto) · whole g · whole a · whole b

Depois, a imagem do quadro "As Notas" (criado no Scratch, "Endless Music Notes Scratch"),
com "pode continuar o desenvolvimento". Em seguida, uma segunda imagem, mais completa:
"eu mandei outra imagem pra voce continuar".

## O que o quadro define (segunda imagem)

O quadro é a fonte de verdade e substitui a leitura do texto e a primeira imagem:

- **6 linhas:** Eighth (1/8), Quarter (1/4), Half (1/2), Half com ponto (3/4), Whole (1) e
  Whole com ponto (3/2).
- **Cada nota em três versões:** natural, sustenido (#) e bemol (b): C, C#, Cb, D, D#, Db…
- **Fá em duas alturas:** F (baixo) e F (alto), cada um com natural, # e b. É o "baixo e
  alto" do texto.
- **Uma cor por nota:** C vermelho, D azul, E roxo, F rosa, G ciano, A verde, B laranja.
- Nomes como no quadro: "Eighth C#", "Half Cb.", "Quarter F# (baixo)", "Whole Fb. (alto)".

Total: 6 figuras × 24 notas = **144 blocos**.

## Contexto

O Pedro Craft (`src/app/features/games/pedro-craft/`) desenha blocos a partir do conteúdo, no
padrão `panel` de `public/data/pedro-craft/blocks.json`. O molde é o commit `4a04a32`
(personagens da Maze Maker): blocos, itens, `loot-tables`, receitas em cadeia, baú infinito,
mochila do Criativo, ajuda e schema da documentação.

O Endless Music não existe no projeto. Os blocos usam a notação musical comum e não copiam a
arte do aplicativo.

## Requisitos obrigatórios

- [x] RO01 — Detalhe novo `note` no padrão `panel`, com `label` `<figura>-<nota>`,
  `-sharp`/`-flat` opcional e `-high` para a nota alta (ex.: `dotted-half-c`,
  `half-f-sharp-high`), validado ao carregar.
- [x] RO02 — Pixel art legível: figura na cor da nota (cabeça cheia ou vazada, haste,
  bandeirinha da colcheia, ponto), letra da nota, # ou b e a barrinha da nota alta na cor da
  marca.
- [x] RO03 — 144 blocos, na ordem do quadro, com as cores do quadro.
- [x] RO04 — Mochila do Criativo com todos; baú infinito com os enfeites.
- [x] RO05 — O bloco toca a nota (altura certa, duração proporcional à figura) ao ser colocado
  e ao ser usado sem um bloco na mão. O fá alto soa uma oitava acima do baixo.
- [x] RO06 — Modo Sobrevivência: 1 bloco branco + 1 flor amarela viram a Eighth C; cada nota
  vira a seguinte, e a última volta a ser bloco branco.
- [x] RO07 — Ajuda: tópico "Notas musicais" e a descrição de cada nota em português
  (ex.: "colcheia de fá sustenido alto").
- [x] RO08 — Schema da documentação atualizado.
- [x] RO09 — Testes de unidade do desenho, do conteúdo, das recusas, do som e da ajuda; e2e
  da mochila do Criativo com as notas.

## Entrega

- Commit com mensagem completa ("NÃO esqueça da mensagem"), merge com a `staging` atualizada
  e push com `--no-verify`.
- `npm run verify` e `vtest` verdes; workflow `verify` do GitHub Actions verde.
