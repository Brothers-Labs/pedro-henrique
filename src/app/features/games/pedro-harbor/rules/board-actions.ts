import { generatorOf, itemChain } from '../data/harbor-items.data';
import type { BoardItem, HarborResult, HarborState, IngredientChainId, Reward } from '../models/harbor.model';
import { moveItem, placeItem } from './board';
import { recordEventTrigger } from './events';
import { levelForXp } from './level';
import { addReward, spend } from './wallet';

/** Chance de um gerador soltar um prêmio no lugar do ingrediente, em ordem de sorteio. */
const BONUS_DROPS: readonly { readonly chance: number; readonly item: BoardItem }[] = [
  { chance: 0.06, item: { chainId: 'coins', level: 1 } },
  { chance: 0.04, item: { chainId: 'energy', level: 1 } },
  { chance: 0.02, item: { chainId: 'gems', level: 1 } },
];

/** Chance de o ingrediente já sair no segundo degrau. */
const SECOND_LEVEL_CHANCE = 0.2;

export const GENERATOR_ENERGY_COST = 1;

/** O que o gerador solta com um sorteio de `random()` entre 0 e 1. */
export function rollGeneratorDrop(chainId: IngredientChainId, roll: number): BoardItem {
  let threshold = 0;

  for (const drop of BONUS_DROPS) {
    threshold += drop.chance;

    if (roll < threshold) {
      return drop.item;
    }
  }

  return { chainId, level: roll < threshold + SECOND_LEVEL_CHANCE ? 2 : 1 };
}

export function isGeneratorUnlocked(state: HarborState, chainId: IngredientChainId): boolean {
  const generator = generatorOf(chainId);

  return generator !== undefined && generator.unlockLevel <= levelForXp(state.xp);
}

/** Toque num gerador: gasta energia e solta um item na primeira casa vazia. */
export function useGenerator(state: HarborState, chainId: IngredientChainId, random: () => number): HarborResult {
  if (!isGeneratorUnlocked(state, chainId)) {
    return { ok: false, reason: 'locked' };
  }

  const wallet = spend(state.wallet, 'energy', GENERATOR_ENERGY_COST);

  if (!wallet) {
    return { ok: false, reason: 'no-energy' };
  }

  const board = placeItem(state.board, rollGeneratorDrop(chainId, random()));

  if (!board) {
    return { ok: false, reason: 'board-full' };
  }

  return { ok: true, state: { ...state, wallet, board } };
}

/** Arrasta um item: juntar dois iguais dá 1 de XP e pode contar no evento da semana. */
export function moveOnBoard(state: HarborState, from: number, to: number, now: number): HarborResult {
  const move = moveItem(state.board, from, to);

  if (move.kind === 'none') {
    return { ok: false, reason: 'not-available' };
  }

  if (move.kind !== 'merged') {
    return { ok: true, state: { ...state, board: move.board } };
  }

  const merged: HarborState = {
    ...state,
    board: move.board,
    xp: state.xp + 1,
    stats: { ...state.stats, merges: state.stats.merges + 1 },
  };

  return { ok: true, state: recordEventTrigger(merged, { kind: 'merged', chainId: move.item.chainId }, now) };
}

/** O que um item de prêmio vira ao ser coletado, ou `null` para ingredientes. */
export function collectReward(item: BoardItem): Reward | null {
  const chain = itemChain(item.chainId);

  if (chain.kind !== 'reward') {
    return null;
  }

  const amount = chain.values[item.level - 1];

  return amount === undefined ? null : { currency: chain.id, amount };
}

/** Toca num item de prêmio para transformá-lo em moedas, energia ou joias. */
export function collectItem(state: HarborState, index: number): HarborResult {
  const item = state.board[index];
  const reward = item ? collectReward(item) : null;

  if (!reward) {
    return { ok: false, reason: 'not-available' };
  }

  const board = [...state.board];
  board[index] = null;

  return {
    ok: true,
    state: {
      ...state,
      board,
      wallet: addReward(state.wallet, reward),
      stats: { ...state.stats, itemsCollected: state.stats.itemsCollected + 1 },
    },
  };
}
