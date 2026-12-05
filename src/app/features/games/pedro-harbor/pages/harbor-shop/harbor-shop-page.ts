import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { PixPaymentDialog } from '../../../../plans/components/pix-payment-dialog/pix-payment-dialog';
import type { PixOrder } from '../../../../plans/pix-order';
import { formatPriceInCents } from '../../../../plans/price.pipe';
import { HarborAdultGate } from '../../components/harbor-adult-gate/harbor-adult-gate';
import { CURRENCY_EMOJI } from '../../data/harbor-items.data';
import { DAILY_GIFT, GEM_PACKS, SHOP_OFFERS } from '../../data/harbor-shop.data';
import type { GemPack, ShopOffer } from '../../models/harbor.model';
import { describeRewardWithEmoji, formatNumber } from '../../rules/format';
import { currentOfferPrice } from '../../rules/shop';
import { GemPackPurchases } from '../../services/gem-pack-purchases.service';
import { HarborStore } from '../../services/harbor-store.service';

interface OfferView {
  readonly offer: ShopOffer;
  readonly priceText: string;
  readonly priceLabel: string;
}

interface GemPackView {
  readonly pack: GemPack;
  readonly priceInReais: string;
}

/**
 * A loja do porto: o presente do dia, as ofertas pagas com joias ou moedas e
 * as joias pagas em reais.
 *
 * O pagamento em reais passa primeiro pelo portão do adulto e depois pelo Pix
 * com a conta conectada: a criança nunca chega sozinha ao dinheiro de verdade.
 */
@Component({
  selector: 'app-harbor-shop-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HarborAdultGate, PixPaymentDialog],
  templateUrl: './harbor-shop-page.html',
  styleUrl: './harbor-shop-page.scss',
})
export class HarborShopPage {
  private readonly store = inject(HarborStore);
  private readonly purchases = inject(GemPackPurchases);

  protected readonly giftText = DAILY_GIFT.map(describeRewardWithEmoji).join(' e ');
  protected readonly canClaimGift = this.store.canClaimDailyGift;

  /** Pacote esperando a resposta do adulto; com valor, o portão fica aberto. */
  protected readonly packAwaitingAdult = signal<GemPack | null>(null);
  /** Pacote sendo pago; com valor, o diálogo do Pix fica aberto. */
  protected readonly checkoutOrder = signal<PixOrder | null>(null);

  protected readonly offers = computed<readonly OfferView[]>(() => {
    const state = this.store.state();
    const now = this.store.now();

    return SHOP_OFFERS.map((offer) => {
      const price = currentOfferPrice(state, offer, now);
      const currencyName = offer.price.currency === 'gems' ? 'joias' : 'moedas';

      return {
        offer,
        priceText: `${CURRENCY_EMOJI[offer.price.currency]} ${formatNumber(price)}`,
        priceLabel: `Comprar ${offer.name} por ${formatNumber(price)} ${currencyName}`,
      };
    });
  });

  protected readonly gemPacks: readonly GemPackView[] = GEM_PACKS.map((pack) => ({
    pack,
    priceInReais: formatPriceInCents(pack.priceInCents),
  }));

  constructor() {
    void this.purchases.sync();
  }

  protected claimGift(): void {
    this.store.claimDailyGift();
  }

  protected buy(offerId: string): void {
    this.store.buyOffer(offerId);
  }

  protected askAdult(pack: GemPack): void {
    this.packAwaitingAdult.set(pack);
  }

  protected openCheckout(): void {
    const pack = this.packAwaitingAdult();

    this.packAwaitingAdult.set(null);

    if (pack) {
      this.checkoutOrder.set(this.purchases.order(pack));
    }
  }
}
