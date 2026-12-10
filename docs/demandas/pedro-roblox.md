---
demandId: pedro-roblox
type: feature
title: Jogo novo de criar personagem, obby e chat (pedido como "pedro-roblox")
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

# Jogo novo de criar personagem, obby e chat (pedido como "pedro-roblox")

## Identificador

`pedro-roblox` (nome provisório da demanda; ver "Atenção: nome e marca").

## Status

Entregue em 2026-12-09 como **Pedro Obby**, em `/jogos/pedro-obby` (branch `feat/pedro-obby`).
O Pedro pediu para continuar esta demanda antes da `pedro-paint-texto-setas-losango-trapezio`,
que segue na fila.

## Decisões tomadas

| Ponto em aberto | Decisão | Por quê |
| --- | --- | --- |
| Nome do jogo e da rota | **Pedro Obby**, em `/jogos/pedro-obby` | nome próprio do site, sem a marca de outra empresa |
| Nome da moeda | **Pedrocoins** (🪙) | mesmo motivo; "Robux" é marca registrada |
| "Clique de Q a W pra falar" | **qualquer letra** abre o chat já com a letra escrita; `Enter` manda e `Esc` desiste; no toque, o botão 💬 Falar | é o que a frase descreve: apertar as letras do teclado para escrever qualquer coisa |
| Teclas do boneco | setas para andar, `Espaço` ou `↑` para pular, `Esc` para pausar | as letras ficam livres para o chat |
| "Testar" | aba própria que abre o obby em tela cheia com o personagem escolhido | é o botão pedido no RO04 |
| "Responder" | aba com as instruções do Pedro e o exemplo do balão | as instruções vieram no pedido |
| Moedas | cada moeda do obby vale 1 Pedrocoin, guardada na hora; a chegada vale +10 | sair no meio não perde o que foi pego |

## O que foi feito

- **Obby** (aba inicial): as 4 etapas, o melhor tempo e o botão "Testar com <nome>".
- **Criar personagem**: pele, cabelo, camiseta, calça e chapéu, com prévia e nome; o que não foi
  comprado aparece com cadeado e leva para a loja.
- **Personagens**: até 12 bonecos; escolher, testar e apagar (o último não pode ser apagado).
- **Testar**: obby em canvas com 4 etapas — primeiros pulos, rio de lava, balsa e elevador que
  mexem, pula-pula e torre —, 3 bandeiras, 14 moedas e a chegada. Caiu ou encostou na lava, volta
  para a última bandeira.
- **Responder**: o chat do obby. O balão aparece acima do nome do personagem e some depois de 6
  segundos; a janela "Conversa" mostra as últimas 6 falas. Nada sai do aparelho.
- **Loja**: 14 itens pagos com Pedrocoins, mostrados no personagem escolhido. Sem dinheiro de
  verdade e sem link externo.
- Cartão na página de jogos, entrada no menu Brincar e desafio da jornada a cada chegada.
- Um teste de unidade joga o obby inteiro com a física real (piloto automático), provando que
  todas as etapas podem ser passadas.

## Pedido original

> quero criar pedro-roblox
>
> ele tem criar personagem, testar, responder, personagens, obby, robux e compra
>
> instruções de responder
> 1 - clique no jogo.
> 2 - testa o obby
> 3 - clique de q a w pra falar qualquer coisa.
> - o balão de chat vai aparecer acima do nome.

## Atenção: nome e marca

"Roblox" e "Robux" são marcas de outra empresa. O jogo precisa ser **original**: mesmo gênero
(personagem de blocos, obby, chat em balão, moeda e loja), mas com nome, moeda, visual e
personagens próprios do site. Antes de começar, confirmar com o Pedro:

- o nome do jogo e da rota (ex.: "Pedro Obby", `/jogos/pedro-obby`);
- o nome da moeda (ex.: "Pedrocoins" ou "moedas").

O código usa só nomes próprios do site, nunca "Roblox" nem "Robux" (ver "Decisões tomadas").

## Objetivo

Um jogo novo em `src/app/features/games/` com estas telas e recursos:

| Pedido | O que é |
| --- | --- |
| criar personagem | editor do boneco de blocos: cor da pele, roupa, chapéu e cabelo |
| personagens | lista dos bonecos criados, para escolher com qual jogar |
| obby | fase de obstáculos (plataformas, pulos, peças que mexem, checkpoints) |
| testar | entra no obby com o personagem escolhido |
| responder | o chat: falar com balão em cima do nome (ver abaixo) |
| moeda e compra | moedas ganhas no obby e loja de roupas e acessórios para o personagem |

## Requisitos obrigatórios

- [x] RO01 — **Criar personagem**: montar o boneco de blocos e salvar com um nome.
- [x] RO02 — **Personagens**: ver, escolher e apagar os bonecos salvos.
- [x] RO03 — **Obby**: pelo menos uma fase de obstáculos com checkpoints; cair volta ao último
  checkpoint.
- [x] RO04 — **Testar**: botão que entra no obby com o boneco escolhido.
- [x] RO05 — **Responder** (chat), seguindo as instruções do Pedro:
  1. clicar no jogo (dar foco ao jogo);
  2. estar testando o obby;
  3. as teclas de **Q a W** abrem a fala para escrever qualquer coisa (confirmar com o Pedro
     se é "a tecla Q abre e W envia" ou outro par de teclas);
  4. o **balão de chat aparece acima do nome** do personagem e some depois de alguns segundos.
- [x] RO06 — **Moeda**: ganhar moedas no obby (coletáveis e chegada); saldo salvo no navegador.
- [x] RO07 — **Compra**: loja de roupas e acessórios com preço em moedas; sem dinheiro de
  verdade, sem link externo e sem coleta de dados.
- [x] RO08 — Textos em português do Brasil com acentuação correta; funciona no teclado e no
  toque.

## Fora do escopo

- Multijogador on-line e chat com outras pessoas (o chat é só local, do próprio jogador).
- Qualquer pagamento real.

## Validação

`npm run verify` completo (typecheck, testes unitários, build e vtest) e o verify do GitHub
Actions verde, como nas outras demandas.
