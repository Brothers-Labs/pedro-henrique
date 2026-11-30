import { DAILY_GIFT, findGemPack, findShopOffer } from '../data/harbor-shop.data';
import type { ConfirmedGemPurchase, HarborResult, HarborState, ShopOffer } from '../models/harbor.model';
import { placeItem } from './board';
import { toDayKey } from './calendar';
import { addReward, addRewards, spend } from './wallet';

/** Quantas vezes a oferta já foi comprada hoje. Compras de outro dia não contam. */
export function purchasesToday(state: HarborState, offerId: string, now: number): number {
  const purchases = state.shopPurchases;

  return purchases?.day === toDayKey(now) ? (purchases.countByOfferId[offerId] ?? 0) : 0;
}

/** Preço de agora: as ofertas que dobram custam o dobro a cada compra do dia. */
export function currentOfferPrice(state: HarborState, offer: ShopOffer, now: number): number {
  if (!offer.doublesEachPurchase) {
    return offer.price.amount;
  }

  return offer.price.amount * 2 ** purchasesToday(state, offer.id, now);
}

export function buyOffer(state: HarborState, offerId: string, now: number): HarborResult {
  const offer = findShopOffer(offerId);

  if (!offer) {
    return { ok: false, reason: 'not-available' };
  }

  const wallet = spend(state.wallet, offer.price.currency, currentOfferPrice(state, offer, now));

  if (!wallet) {
    return { ok: false, reason: offer.price.currency === 'gems' ? 'not-enough-gems' : 'not-enough-coins' };
  }

  const today = toDayKey(now);
  const countByOfferId = state.shopPurchases?.day === today ? state.shopPurchases.countByOfferId : {};
  const shopPurchases = {
    day: today,
    countByOfferId: { ...countByOfferId, [offer.id]: (countByOfferId[offer.id] ?? 0) + 1 },
  };

  if (offer.grant.kind === 'currency') {
    return { ok: true, state: { ...state, wallet: addReward(wallet, offer.grant.reward), shopPurchases } };
  }

  const board = placeItem(state.board, offer.grant.item);

  if (!board) {
    return { ok: false, reason: 'board-full' };
  }

  return { ok: true, state: { ...state, wallet, board, shopPurchases } };
}

export function canClaimDailyGift(state: HarborState, now: number): boolean {
  return state.lastDailyGiftDay !== toDayKey(now);
}

export function claimDailyGift(state: HarborState, now: number): HarborResult {
  if (!canClaimDailyGift(state, now)) {
    return { ok: false, reason: 'already-done' };
  }

  return {
    ok: true,
    state: { ...state, wallet: addRewards(state.wallet, DAILY_GIFT), lastDailyGiftDay: toDayKey(now) },
  };
}

export interface GemCredit {
  readonly state: HarborState;
  readonly creditedGems: number;
}

/** Credita as compras conferidas que ainda não entraram. Pacotes desconhecidos são ignorados. */
export function creditGemPurchases(state: HarborState, purchases: readonly ConfirmedGemPurchase[]): GemCredit {
  const credited = new Set(state.creditedPurchaseIds);
  let creditedGems = 0;

  for (const purchase of purchases) {
    const pack = findGemPack(purchase.productId);

    if (!pack || credited.has(purchase.id)) {
      continue;
    }

    credited.add(purchase.id);
    creditedGems += pack.gems;
  }

  if (creditedGems === 0) {
    return { state, creditedGems };
  }

  return {
    state: {
      ...state,
      wallet: { ...state.wallet, gems: state.wallet.gems + creditedGems },
      creditedPurchaseIds: [...credited],
    },
    creditedGems,
  };
}
