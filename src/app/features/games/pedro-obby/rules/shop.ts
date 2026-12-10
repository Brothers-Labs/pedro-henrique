import { findWardrobeItem } from '../data/obby-wardrobe.data';
import type { ObbyResult, ObbyState } from '../models/obby.model';
import { ownsItem } from './wardrobe';

/** Compra um item do guarda-roupa com Pedrocoins. Não existe dinheiro de verdade no Pedro Obby. */
export function buyItem(state: ObbyState, itemId: string): ObbyResult {
  const item = findWardrobeItem(itemId);

  if (!item) {
    return { ok: false, reason: 'unknown-item' };
  }

  if (ownsItem(state, item.id)) {
    return { ok: false, reason: 'already-owned' };
  }

  if (state.coins < item.price) {
    return { ok: false, reason: 'not-enough-coins' };
  }

  return { ok: true, state: { ...state, coins: state.coins - item.price, ownedItemIds: [...state.ownedItemIds, item.id] } };
}
