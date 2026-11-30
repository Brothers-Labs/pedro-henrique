import type { BoardItem, ChainId, Currency, HarborGenerator, ItemChain, ItemStage } from '../models/harbor.model';

export const ITEM_CHAINS: readonly ItemChain[] = [
  {
    kind: 'ingredient',
    id: 'fish',
    label: 'Peixes',
    stages: [
      { name: 'Camarão', emoji: '🦐' },
      { name: 'Peixinho', emoji: '🐟' },
      { name: 'Peixe colorido', emoji: '🐠' },
      { name: 'Caranguejo', emoji: '🦀' },
      { name: 'Lagosta', emoji: '🦞' },
      { name: 'Polvo', emoji: '🐙' },
    ],
  },
  {
    kind: 'ingredient',
    id: 'garden',
    label: 'Horta',
    stages: [
      { name: 'Broto', emoji: '🌱' },
      { name: 'Cenoura', emoji: '🥕' },
      { name: 'Batata', emoji: '🥔' },
      { name: 'Milho', emoji: '🌽' },
      { name: 'Brócolis', emoji: '🥦' },
      { name: 'Abóbora', emoji: '🎃' },
    ],
  },
  {
    kind: 'ingredient',
    id: 'bakery',
    label: 'Celeiro',
    stages: [
      { name: 'Trigo', emoji: '🌾' },
      { name: 'Ovo', emoji: '🥚' },
      { name: 'Queijo', emoji: '🧀' },
      { name: 'Mel', emoji: '🍯' },
      { name: 'Bolinho', emoji: '🧁' },
      { name: 'Rosquinha', emoji: '🍩' },
    ],
  },
  {
    kind: 'ingredient',
    id: 'orchard',
    label: 'Pomar',
    stages: [
      { name: 'Cereja', emoji: '🍒' },
      { name: 'Morango', emoji: '🍓' },
      { name: 'Laranja', emoji: '🍊' },
      { name: 'Abacaxi', emoji: '🍍' },
      { name: 'Melancia', emoji: '🍉' },
      { name: 'Cesta de frutas', emoji: '🧺' },
    ],
  },
  {
    kind: 'reward',
    id: 'coins',
    label: 'Moedas',
    stages: [
      { name: 'Moeda', emoji: '🪙' },
      { name: 'Saquinho de moedas', emoji: '💰' },
      { name: 'Baú de moedas', emoji: '🧰' },
    ],
    values: [5, 15, 40],
  },
  {
    kind: 'reward',
    id: 'energy',
    label: 'Energia',
    stages: [
      { name: 'Raio', emoji: '⚡' },
      { name: 'Pilha', emoji: '🔋' },
      { name: 'Tempestade de energia', emoji: '🌩️' },
    ],
    values: [5, 15, 40],
  },
  {
    kind: 'reward',
    id: 'gems',
    label: 'Joias',
    stages: [
      { name: 'Joia', emoji: '💎' },
      { name: 'Joia brilhante', emoji: '💠' },
      { name: 'Coroa de joias', emoji: '👑' },
    ],
    values: [1, 3, 10],
  },
];

export const HARBOR_GENERATORS: readonly HarborGenerator[] = [
  { chainId: 'fish', name: 'Rede de pesca', emoji: '🎣', unlockLevel: 1 },
  { chainId: 'garden', name: 'Horta', emoji: '🪴', unlockLevel: 1 },
  { chainId: 'bakery', name: 'Celeiro', emoji: '🛖', unlockLevel: 2 },
  { chainId: 'orchard', name: 'Pomar', emoji: '🌳', unlockLevel: 3 },
];

export const CURRENCY_EMOJI: Readonly<Record<Currency, string>> = { coins: '🪙', energy: '⚡', gems: '💎' };

const CHAINS_BY_ID: ReadonlyMap<ChainId, ItemChain> = new Map(ITEM_CHAINS.map((chain) => [chain.id, chain]));

export function itemChain(chainId: ChainId): ItemChain {
  const chain = CHAINS_BY_ID.get(chainId);

  if (!chain) {
    throw new Error(`Pedro Harbor: cadeia de itens desconhecida "${chainId}".`);
  }

  return chain;
}

export function isChainId(value: unknown): value is ChainId {
  return typeof value === 'string' && CHAINS_BY_ID.has(value as ChainId);
}

export function maxLevelOf(chainId: ChainId): number {
  return itemChain(chainId).stages.length;
}

export function itemStage(item: BoardItem): ItemStage {
  const stage = itemChain(item.chainId).stages[item.level - 1];

  if (!stage) {
    throw new Error(`Pedro Harbor: a cadeia "${item.chainId}" não tem o nível ${item.level}.`);
  }

  return stage;
}

export function generatorOf(chainId: ChainId): HarborGenerator | undefined {
  return HARBOR_GENERATORS.find((generator) => generator.chainId === chainId);
}
