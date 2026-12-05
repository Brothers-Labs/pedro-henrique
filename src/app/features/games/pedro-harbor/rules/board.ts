import { maxLevelOf } from '../data/harbor-items.data';
import type { Board, BoardItem } from '../models/harbor.model';

export const BOARD_COLUMNS = 7;
export const BOARD_ROWS = 8;
export const BOARD_SIZE = BOARD_COLUMNS * BOARD_ROWS;

/** O que aconteceu ao levar um item de uma casa para outra. */
export type BoardMove =
  | { readonly kind: 'merged'; readonly board: Board; readonly item: BoardItem }
  | { readonly kind: 'moved'; readonly board: Board }
  | { readonly kind: 'swapped'; readonly board: Board }
  | { readonly kind: 'none' };

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => null);
}

export function isSameItem(first: BoardItem, second: BoardItem): boolean {
  return first.chainId === second.chainId && first.level === second.level;
}

export function canMerge(first: BoardItem, second: BoardItem): boolean {
  return isSameItem(first, second) && first.level < maxLevelOf(first.chainId);
}

export function isValidCellIndex(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < BOARD_SIZE;
}

/**
 * Leva o item de `from` para `to`: dois iguais viram o degrau seguinte, casa
 * vazia recebe o item e dois diferentes trocam de lugar.
 */
export function moveItem(board: Board, from: number, to: number): BoardMove {
  const source = board[from];

  if (!isValidCellIndex(from) || !isValidCellIndex(to) || from === to || !source) {
    return { kind: 'none' };
  }

  const target = board[to] ?? null;
  const next = [...board];

  if (target && canMerge(source, target)) {
    const item: BoardItem = { chainId: source.chainId, level: source.level + 1 };

    next[from] = null;
    next[to] = item;

    return { kind: 'merged', board: next, item };
  }

  next[from] = target;
  next[to] = source;

  return target ? { kind: 'swapped', board: next } : { kind: 'moved', board: next };
}

/** Põe o item na primeira casa vazia, ou devolve `null` com o tabuleiro cheio. */
export function placeItem(board: Board, item: BoardItem): Board | null {
  const emptyIndex = board.indexOf(null);

  if (emptyIndex === -1) {
    return null;
  }

  const next = [...board];
  next[emptyIndex] = item;

  return next;
}

export function countMatching(board: Board, item: BoardItem): number {
  return board.filter((cell) => cell !== null && isSameItem(cell, item)).length;
}

/** Tira do tabuleiro um item de cada da lista, ou devolve `null` se faltar algum. */
export function removeItems(board: Board, items: readonly BoardItem[]): Board | null {
  const next = [...board];

  for (const item of items) {
    const index = next.findIndex((cell) => cell !== null && isSameItem(cell, item));

    if (index === -1) {
      return null;
    }

    next[index] = null;
  }

  return next;
}
