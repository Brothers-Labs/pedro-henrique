import { findRecipe, HARBOR_CUSTOMERS, HARBOR_RECIPES } from '../data/harbor-kitchen.data';
import type { Board, HarborResult, HarborState, KitchenOrder, Recipe } from '../models/harbor.model';
import { countMatching, isSameItem, removeItems } from './board';
import { recordEventTrigger } from './events';
import { levelForXp } from './level';

export const ORDER_SLOTS = 3;

export interface OrderReward {
  readonly coins: number;
  readonly xp: number;
}

/** Quanto um prato paga: cada degrau a mais num ingrediente dobra o valor dele. */
export function orderReward(recipe: Recipe): OrderReward {
  return recipe.ingredients.reduce<OrderReward>(
    (total, ingredient) => ({
      coins: total.coins + 4 * 2 ** (ingredient.level - 1),
      xp: total.xp + 2 * ingredient.level,
    }),
    { coins: 0, xp: 0 },
  );
}

/** Todos os ingredientes estão no tabuleiro, contando repetidos? */
export function canCook(board: Board, recipe: Recipe): boolean {
  return recipe.ingredients.every((ingredient) => {
    const needed = recipe.ingredients.filter((other) => isSameItem(other, ingredient)).length;

    return countMatching(board, ingredient) >= needed;
  });
}

export function unlockedRecipes(xp: number): readonly Recipe[] {
  const level = levelForXp(xp);

  return HARBOR_RECIPES.filter((recipe) => recipe.unlockLevel <= level);
}

/** Completa os pedidos abertos até `ORDER_SLOTS`, evitando repetir prato quando há outros. */
export function fillOrders(state: HarborState, random: () => number): HarborState {
  const orders = [...state.orders];
  let nextOrderNumber = state.nextOrderNumber;
  const recipes = unlockedRecipes(state.xp);

  while (orders.length < ORDER_SLOTS) {
    const openRecipeIds = new Set(orders.map((order) => order.recipeId));
    const fresh = recipes.filter((recipe) => !openRecipeIds.has(recipe.id));
    const recipe = pick(fresh.length > 0 ? fresh : recipes, random);
    const customer = pick(HARBOR_CUSTOMERS, random);

    orders.push({ id: `pedido-${nextOrderNumber}`, customerId: customer.id, recipeId: recipe.id });
    nextOrderNumber += 1;
  }

  return { ...state, orders, nextOrderNumber };
}

export function deliverOrder(state: HarborState, orderId: string, random: () => number, now: number): HarborResult {
  const order: KitchenOrder | undefined = state.orders.find((candidate) => candidate.id === orderId);
  const recipe = order ? findRecipe(order.recipeId) : undefined;

  if (!order || !recipe) {
    return { ok: false, reason: 'not-available' };
  }

  const board = removeItems(state.board, recipe.ingredients);

  if (!board) {
    return { ok: false, reason: 'missing-items' };
  }

  const reward = orderReward(recipe);
  const delivered: HarborState = {
    ...state,
    board,
    wallet: { ...state.wallet, coins: state.wallet.coins + reward.coins },
    xp: state.xp + reward.xp,
    orders: state.orders.filter((candidate) => candidate.id !== orderId),
    stats: { ...state.stats, ordersDelivered: state.stats.ordersDelivered + 1 },
  };

  return { ok: true, state: fillOrders(recordEventTrigger(delivered, { kind: 'order-delivered' }, now), random) };
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}
