import type { CourseCoin, CoursePlatform, ObbyCourse } from '../models/obby.model';

/**
 * O obby do Pedro, em blocos: cada unidade é um bloco, e o boneco tem um
 * bloco de largura e um e meio de altura.
 *
 * As distâncias foram escolhidas para o pulo comum (quase 3 blocos de altura
 * e 5 de distância): os vãos têm 2 blocos e nenhum degrau sobe mais de 1.
 * O elevador sobe a partir da altura da balsa, então dá para pular nele a
 * qualquer momento. Só a torre do fim precisa do pula-pula.
 */
const PLATFORMS: readonly CoursePlatform[] = [
  // Etapa 1 — os primeiros pulos.
  { id: 'start', kind: 'ground', x: 0, y: 10, width: 9, height: 1 },
  { id: 'step-1', kind: 'ground', x: 11, y: 9, width: 3, height: 1 },
  { id: 'step-2', kind: 'ground', x: 16, y: 8, width: 3, height: 1 },
  { id: 'step-3', kind: 'ground', x: 21, y: 9, width: 3, height: 1 },
  { id: 'checkpoint-1', kind: 'checkpoint', x: 26, y: 9, width: 4, height: 1 },

  // Etapa 2 — o rio de lava.
  { id: 'lava-river-1', kind: 'lava', x: 30, y: 12, width: 23, height: 1 },
  { id: 'rock-1', kind: 'ground', x: 32, y: 9, width: 2, height: 1 },
  { id: 'rock-2', kind: 'ground', x: 36, y: 8, width: 2, height: 1 },
  { id: 'rock-3', kind: 'ground', x: 40, y: 9, width: 2, height: 1 },
  { id: 'bridge', kind: 'ground', x: 44, y: 9, width: 7, height: 1 },
  { id: 'lava-block', kind: 'lava', x: 47, y: 8.4, width: 1, height: 0.6 },
  { id: 'checkpoint-2', kind: 'checkpoint', x: 53, y: 9, width: 4, height: 1 },

  // Etapa 3 — plataformas que mexem.
  { id: 'lava-river-2', kind: 'lava', x: 57, y: 12, width: 21, height: 1 },
  { id: 'ferry', kind: 'moving', x: 59, y: 9, width: 3, height: 0.6, motion: { dx: 4, dy: 0, periodSeconds: 4 } },
  { id: 'elevator', kind: 'moving', x: 68, y: 9, width: 3, height: 0.6, motion: { dx: 0, dy: -3, periodSeconds: 3.5 } },
  { id: 'ledge', kind: 'ground', x: 73, y: 7, width: 3, height: 1 },
  { id: 'checkpoint-3', kind: 'checkpoint', x: 78, y: 8, width: 4, height: 1 },

  // Etapa 4 — o pula-pula e a torre.
  { id: 'yard-left', kind: 'ground', x: 82, y: 10, width: 4, height: 1 },
  { id: 'bounce-pad', kind: 'bounce', x: 86, y: 10, width: 2, height: 1 },
  { id: 'yard-right', kind: 'ground', x: 88, y: 10, width: 2, height: 1 },
  { id: 'lava-river-3', kind: 'lava', x: 90, y: 12, width: 21, height: 1 },
  { id: 'tower', kind: 'ground', x: 91, y: 4.5, width: 4, height: 1 },
  { id: 'stair-1', kind: 'ground', x: 97, y: 6, width: 2, height: 1 },
  { id: 'stair-2', kind: 'ground', x: 101, y: 7, width: 2, height: 1 },
  { id: 'finish', kind: 'finish', x: 105, y: 8, width: 6, height: 1 },
];

const COIN_SPOTS: readonly (readonly [number, number])[] = [
  [12.5, 7.5],
  [17.5, 6.5],
  [22.5, 7.5],
  [33, 7.5],
  [37, 6.5],
  [41, 7.5],
  [47.5, 6.6],
  [64.5, 7.5],
  [69.5, 4.5],
  [74.5, 5.5],
  [87, 5],
  [93, 2.5],
  [98, 4.5],
  [102, 5.5],
];

const COINS: readonly CourseCoin[] = COIN_SPOTS.map(([x, y], index) => ({ id: `coin-${index + 1}`, x, y }));

export const OBBY_COURSE: ObbyCourse = {
  name: 'Obby do Pedro',
  spawn: { x: 2, y: 8.5 },
  stages: [
    { name: 'Primeiros pulos', emoji: '🟩', description: 'Pule de bloco em bloco até a primeira bandeira.' },
    { name: 'Rio de lava', emoji: '🌋', description: 'Pedras no meio da lava. Encostou na lava, volta para a bandeira!' },
    { name: 'Peças que mexem', emoji: '🛗', description: 'Suba na balsa que vai e volta e no elevador que sobe e desce.' },
    { name: 'Pula-pula e torre', emoji: '🏆', description: 'Use o pula-pula para chegar à torre e desça até a chegada.' },
  ],
  platforms: PLATFORMS,
  coins: COINS,
  fallLimitY: 16,
};

/** Pedrocoins ganhas ao chegar ao fim do obby, além das moedas pegas no caminho. */
export const FINISH_REWARD = 10;
