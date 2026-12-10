import { WARDROBE } from '../data/obby-wardrobe.data';
import type { ObbyState } from '../models/obby.model';

/** Os itens de preço zero: vêm com o jogo e não precisam ser guardados. */
const FREE_ITEM_IDS: ReadonlySet<string> = new Set(WARDROBE.filter((item) => item.price === 0).map((item) => item.id));

export function isFreeItem(itemId: string): boolean {
  return FREE_ITEM_IDS.has(itemId);
}

export function ownsItem(state: ObbyState, itemId: string): boolean {
  return isFreeItem(itemId) || state.ownedItemIds.includes(itemId);
}
