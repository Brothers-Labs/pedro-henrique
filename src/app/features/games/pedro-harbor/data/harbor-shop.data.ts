import type { GemPack, Reward, ShopOffer } from '../models/harbor.model';

/**
 * Ofertas da loja do porto.
 *
 * A energia comprada com joias dobra de preço a cada compra do dia: assim a
 * loja ajuda quando falta energia, sem virar o jeito principal de jogar.
 */
export const SHOP_OFFERS: readonly ShopOffer[] = [
  {
    id: 'energia-100',
    name: '100 de energia',
    emoji: '⚡',
    price: { currency: 'gems', amount: 10 },
    grant: { kind: 'currency', reward: { currency: 'energy', amount: 100 } },
    doublesEachPurchase: true,
  },
  {
    id: 'bau-de-energia',
    name: 'Baú de energia',
    emoji: '🔋',
    price: { currency: 'gems', amount: 24 },
    grant: { kind: 'currency', reward: { currency: 'energy', amount: 300 } },
    doublesEachPurchase: true,
  },
  {
    id: 'energia-por-moedas',
    name: '10 de energia',
    emoji: '⚡',
    price: { currency: 'coins', amount: 30 },
    grant: { kind: 'currency', reward: { currency: 'energy', amount: 10 } },
    doublesEachPurchase: true,
  },
  {
    id: 'saco-de-moedas',
    name: '100 moedas',
    emoji: '💰',
    price: { currency: 'gems', amount: 10 },
    grant: { kind: 'currency', reward: { currency: 'coins', amount: 100 } },
    doublesEachPurchase: false,
  },
  {
    id: 'peixe-colorido',
    name: 'Peixe colorido',
    emoji: '🐠',
    price: { currency: 'gems', amount: 4 },
    grant: { kind: 'item', item: { chainId: 'fish', level: 3 } },
    doublesEachPurchase: false,
  },
  {
    id: 'milho',
    name: 'Milho',
    emoji: '🌽',
    price: { currency: 'gems', amount: 6 },
    grant: { kind: 'item', item: { chainId: 'garden', level: 4 } },
    doublesEachPurchase: false,
  },
];

/** Presente grátis, uma vez por dia. */
export const DAILY_GIFT: readonly Reward[] = [
  { currency: 'energy', amount: 15 },
  { currency: 'coins', amount: 10 },
];

/** Pacotes pagos em reais por Pix. O valor de cada um também está em `docs/payments-api.md`. */
export const GEM_PACKS: readonly GemPack[] = [
  { id: 'harbor-gems-50', name: 'Punhado de Joias', emoji: '💎', gems: 50, priceInCents: 199 },
  { id: 'harbor-gems-100', name: 'Baú de Joias', emoji: '👑', gems: 100, priceInCents: 499 },
];

export function findShopOffer(offerId: string): ShopOffer | undefined {
  return SHOP_OFFERS.find((offer) => offer.id === offerId);
}

export function findGemPack(packId: string): GemPack | undefined {
  return GEM_PACKS.find((pack) => pack.id === packId);
}
