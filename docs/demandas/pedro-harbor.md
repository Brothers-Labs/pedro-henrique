---
demandId: pedro-harbor
type: epic
title: Pedro Harbor — jogo de juntar peças no porto, com cozinha, eventos e loja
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

# Pedro Harbor — jogo de juntar peças no porto, com cozinha, eventos e loja

## Identificador

`pedro-harbor`

## Status

Em desenvolvimento na branch `feat/pedro-harbor`, a partir da `staging`.

## Pedido original

> quero criar pedro harbor
>
> ele tem, cozinha, eventos de gossip harbor, perfil, construção em moeda, geradores e shop
>
> ao coletar, tem moedas, energia e joias
>
> tem reais de gemas — 50, R$ 1,99
>
> 100 energias, 10 gemas · baú de energia, 24 · quando compra, vai multiplicando ·
> 100 gemas, R$ 4,99
>
> tem confirmação de adulto

## Contexto

O site já tem vários jogos em `src/app/features/games/` (Pedro Maker, Pedro Craft,
Pedro Sprunks, Pedro Pedrerê e outros). Também já recebe pagamento por Pix com conferência
manual, nos planos e nos passes da Temporada do Pedro (`docs/payments-api.md`,
`src/app/features/plans/pix-payment.service.ts`). O jogo é usado por uma criança autista,
no tablet e no computador.

## Objetivo

Entregar o Pedro Harbor em `/jogos/pedro-harbor`: um jogo de juntar peças iguais num
porto. A criança junta itens, cozinha pedidos, constrói o porto com moedas e participa de
eventos.

## Direção criativa

O Pedro citou o Gossip Harbor como referência do **gênero** (merge game). O Pedro Harbor
é um jogo **original**: nome, personagens, história, arte, sons, itens e eventos são
próprios do site. Nada é copiado do Gossip Harbor (nem nome, nem personagens, nem enredo,
nem visual). Os eventos são do porto do Pedro, por exemplo "Festa dos Barcos" e "Semana da
Pescaria".

## Módulos

| Módulo | O que faz |
| --- | --- |
| Tabuleiro e geradores | Geradores (caixa de pesca, horta, forno) gastam energia e soltam itens; dois itens iguais viram um item do nível seguinte. |
| Cozinha | Clientes pedem pratos; a criança entrega itens do tabuleiro e recebe moedas. |
| Construção | Áreas do porto (cais, farol, mercado, casa) são reformadas gastando moedas. |
| Eventos | Eventos com tempo e trilha de recompensas próprias. |
| Perfil | Nome, avatar, nível, área do porto concluída e conquistas. |
| Loja | Compra de energia, itens e geradores com joias; compra de joias com reais. |

## Moedas do jogo

| Recurso | Como ganha | Para que serve |
| --- | --- | --- |
| Moedas | Pedidos da cozinha, baús, eventos | Construção do porto |
| Energia | Recarga com o tempo, baús, loja | Tocar nos geradores |
| Joias | Baús raros, eventos, compra com reais | Loja (energia, itens, acelerar) |

## Joias com reais

| Pacote | Joias | Valor | `productType` | `productId` | `amountInCents` |
| --- | --- | --- | --- | --- | --- |
| Punhado de Joias | 50 | R$ 1,99 | `gem-pack` | `harbor-gems-50` | `199` |
| Baú de Joias | 100 | R$ 4,99 | `gem-pack` | `harbor-gems-100` | `499` |

- Antes do Pix aparece a **confirmação de adulto**: uma conta de multiplicar (de 6 × 6 a
  9 × 9). Errar troca a conta.
- Usa o mesmo fluxo Pix com conferência manual dos passes da Temporada: a criança **não**
  paga sozinha; o adulto copia a chave, paga no app do banco e anexa o comprovante.
- As joias só são creditadas depois da confirmação do servidor; nada é liberado só pelo
  envio do comprovante.
- O tipo `gem-pack` entra em `pix-payment.service.ts`, no evento de analytics
  `pix_receipt_sent` e em `docs/payments-api.md` (`GET /payments/gem-packs`).

## Loja com joias e moedas

| Oferta | Preço | O que dá |
| --- | --- | --- |
| 100 de energia | 10 joias, dobrando a cada compra do dia | +100 de energia |
| Baú de energia | 24 joias, dobrando a cada compra do dia | +300 de energia |
| 10 de energia | 30 moedas, dobrando a cada compra do dia | +10 de energia |
| 100 moedas | 10 joias | +100 moedas |
| Peixe colorido / Milho | 4 / 6 joias | o item no tabuleiro |
| Presente do dia | grátis, uma vez por dia | +15 de energia e +10 moedas |

O preço que dobra volta ao normal no dia seguinte.

## Requisitos obrigatórios

- [ ] RO01 — Rota `/jogos/pedro-harbor` e cartão na página de Jogos.
- [ ] RO02 — Tabuleiro com geradores, junção de itens iguais e cadeias de itens em JSON
  validado.
- [ ] RO03 — Energia com recarga por tempo e limite máximo.
- [ ] RO04 — Cozinha com pedidos que pagam moedas.
- [ ] RO05 — Construção do porto em etapas pagas com moedas.
- [ ] RO06 — Pelo menos um evento com tempo e trilha de recompensas.
- [ ] RO07 — Perfil do jogador.
- [ ] RO08 — Loja com itens pagos em joias.
- [ ] RO09 — Pacotes de 50 joias (R$ 1,99) e 100 joias (R$ 4,99) pelo fluxo Pix existente,
  com confirmação de adulto antes.
- [ ] RO10 — Progresso salvo localmente em JSON versionado, pronto para sincronizar com um
  backend.
- [ ] RO11 — Funciona no toque (tablet) e no mouse, com textos em português correto.

## Decisões

1. A compra de joias com reais fica atrás de uma confirmação de adulto (pedido do Pedro).
2. O conteúdo do baú de energia (300 de energia) foi definido no desenvolvimento; o Pedro
   pediu só o preço de 24 joias.

## Entrega

- Commit, merge com a `staging` atualizada e push com `--no-verify`.
- `npm run verify` e `vtest` verdes; workflow `verify` do GitHub Actions verde.
