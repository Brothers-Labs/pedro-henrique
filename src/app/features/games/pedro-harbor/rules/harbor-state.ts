import { findBuildTask } from '../data/harbor-areas.data';
import { isChainId, maxLevelOf } from '../data/harbor-items.data';
import { findCustomer, findRecipe } from '../data/harbor-kitchen.data';
import { findShopOffer } from '../data/harbor-shop.data';
import type {
  Board,
  BoardCell,
  EventProgress,
  HarborProfile,
  HarborState,
  HarborStats,
  KitchenOrder,
  ShopPurchasesOfDay,
  Wallet,
} from '../models/harbor.model';
import { BOARD_SIZE, createEmptyBoard } from './board';
import { MAX_ENERGY } from './energy';
import { fillOrders } from './kitchen';
import { DEFAULT_PROFILE, isHarborAvatar, normalizeProfileName } from './profile';

const STARTING_WALLET: Wallet = { coins: 20, energy: MAX_ENERGY, gems: 10 };
const EMPTY_STATS: HarborStats = { merges: 0, ordersDelivered: 0, tasksBuilt: 0, itemsCollected: 0 };
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** O porto de quem chega agora: alguns itens para a primeira junção e pedidos abertos. */
export function createInitialState(now: number, random: () => number): HarborState {
  const board = [...createEmptyBoard()];

  board[0] = { chainId: 'fish', level: 1 };
  board[1] = { chainId: 'fish', level: 1 };
  board[7] = { chainId: 'garden', level: 1 };
  board[8] = { chainId: 'garden', level: 1 };
  board[14] = { chainId: 'coins', level: 1 };

  return fillOrders(
    {
      version: 1,
      board,
      wallet: STARTING_WALLET,
      energyUpdatedAt: now,
      xp: 0,
      orders: [],
      nextOrderNumber: 1,
      builtTaskIds: [],
      event: null,
      profile: DEFAULT_PROFILE,
      stats: EMPTY_STATS,
      lastDailyGiftDay: null,
      shopPurchases: null,
      creditedPurchaseIds: [],
    },
    random,
  );
}

/**
 * Lê o porto guardado no aparelho.
 *
 * O storage é entrada externa: pode vir de uma versão antiga ou ter sido
 * editado à mão. Cada parte estragada volta ao começo sozinha, sem levar as
 * outras junto — um pedido inválido não apaga as moedas da criança.
 */
export function parseHarborState(raw: string | null, now: number, random: () => number): HarborState {
  const initial = createInitialState(now, random);

  if (raw === null) {
    return initial;
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    console.warn('Pedro Harbor: o jogo guardado não é um JSON válido; começando um porto novo.');
    return initial;
  }

  if (!isRecord(parsed) || parsed['version'] !== 1) {
    console.warn('Pedro Harbor: o jogo guardado é de uma versão desconhecida; começando um porto novo.');
    return initial;
  }

  const state: HarborState = {
    version: 1,
    board: parseBoard(parsed['board']) ?? initial.board,
    wallet: parseWallet(parsed['wallet']) ?? initial.wallet,
    energyUpdatedAt: parseCount(parsed['energyUpdatedAt']) ?? now,
    xp: parseCount(parsed['xp']) ?? 0,
    orders: parseOrders(parsed['orders']),
    nextOrderNumber: Math.max(1, parseCount(parsed['nextOrderNumber']) ?? 1),
    builtTaskIds: parseStringList(parsed['builtTaskIds']).filter((id) => findBuildTask(id) !== undefined),
    event: parseEventProgress(parsed['event']),
    profile: parseProfile(parsed['profile']),
    stats: parseStats(parsed['stats']),
    lastDailyGiftDay: parseDayKey(parsed['lastDailyGiftDay']),
    shopPurchases: parseShopPurchases(parsed['shopPurchases']),
    creditedPurchaseIds: parseStringList(parsed['creditedPurchaseIds']),
  };

  return fillOrders(state, random);
}

function parseBoard(value: unknown): Board | null {
  if (!Array.isArray(value) || value.length !== BOARD_SIZE) {
    return null;
  }

  const cells: readonly unknown[] = value;

  return cells.map(parseCell);
}

function parseCell(value: unknown): BoardCell {
  if (!isRecord(value)) {
    return null;
  }

  const { chainId, level } = value;

  if (!isChainId(chainId) || typeof level !== 'number' || !Number.isInteger(level)) {
    return null;
  }

  return level >= 1 && level <= maxLevelOf(chainId) ? { chainId, level } : null;
}

function parseWallet(value: unknown): Wallet | null {
  if (!isRecord(value)) {
    return null;
  }

  const coins = parseCount(value['coins']);
  const energy = parseCount(value['energy']);
  const gems = parseCount(value['gems']);

  return coins === null || energy === null || gems === null ? null : { coins, energy, gems };
}

function parseOrders(value: unknown): readonly KitchenOrder[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const entries: readonly unknown[] = value;

  return entries.flatMap((entry): KitchenOrder[] => {
    if (!isRecord(entry)) {
      return [];
    }

    const { id, customerId, recipeId } = entry;

    if (typeof id !== 'string' || typeof customerId !== 'string' || typeof recipeId !== 'string') {
      return [];
    }

    return findCustomer(customerId) && findRecipe(recipeId) ? [{ id, customerId, recipeId }] : [];
  });
}

function parseEventProgress(value: unknown): EventProgress | null {
  if (!isRecord(value) || typeof value['instanceId'] !== 'string') {
    return null;
  }

  const claimedTiers = Array.isArray(value['claimedTiers'])
    ? (value['claimedTiers'] as readonly unknown[]).filter(
        (tier): tier is number => typeof tier === 'number' && Number.isInteger(tier) && tier >= 0,
      )
    : [];

  return { instanceId: value['instanceId'], points: parseCount(value['points']) ?? 0, claimedTiers };
}

function parseProfile(value: unknown): HarborProfile {
  if (!isRecord(value)) {
    return DEFAULT_PROFILE;
  }

  const name = typeof value['name'] === 'string' ? normalizeProfileName(value['name']) : '';

  return {
    name: name === '' ? DEFAULT_PROFILE.name : name,
    avatar: isHarborAvatar(value['avatar']) ? value['avatar'] : DEFAULT_PROFILE.avatar,
  };
}

function parseStats(value: unknown): HarborStats {
  if (!isRecord(value)) {
    return EMPTY_STATS;
  }

  return {
    merges: parseCount(value['merges']) ?? 0,
    ordersDelivered: parseCount(value['ordersDelivered']) ?? 0,
    tasksBuilt: parseCount(value['tasksBuilt']) ?? 0,
    itemsCollected: parseCount(value['itemsCollected']) ?? 0,
  };
}

function parseShopPurchases(value: unknown): ShopPurchasesOfDay | null {
  const day = isRecord(value) ? parseDayKey(value['day']) : null;

  if (!isRecord(value) || day === null || !isRecord(value['countByOfferId'])) {
    return null;
  }

  const countByOfferId: Record<string, number> = {};

  for (const [offerId, count] of Object.entries(value['countByOfferId'])) {
    const parsedCount = parseCount(count);

    if (findShopOffer(offerId) && parsedCount !== null) {
      countByOfferId[offerId] = parsedCount;
    }
  }

  return { day, countByOfferId };
}

function parseDayKey(value: unknown): string | null {
  return typeof value === 'string' && DAY_KEY_PATTERN.test(value) ? value : null;
}

function parseStringList(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const entries: readonly unknown[] = value;

  return [...new Set(entries.filter((entry): entry is string => typeof entry === 'string' && entry !== ''))];
}

/** Inteiro não negativo e finito; qualquer outra coisa é `null`. */
function parseCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
