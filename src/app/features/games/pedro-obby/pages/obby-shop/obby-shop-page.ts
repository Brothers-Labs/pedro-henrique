import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ObbyAvatar } from '../../components/obby-avatar/obby-avatar';
import { FINISH_REWARD } from '../../data/obby-course.data';
import { itemsForSlot, WARDROBE_SLOTS } from '../../data/obby-wardrobe.data';
import type { WardrobeItem } from '../../models/obby.model';
import { ObbyStore } from '../../services/obby-store.service';

/** Só o que custa Pedrocoins vai para a loja; o resto já vem com o jogo. */
const SHOP_SECTIONS = WARDROBE_SLOTS.map((info) => ({
  ...info,
  items: itemsForSlot(info.slot).filter((item) => item.price > 0),
}));

/**
 * A loja: roupas e acessórios pagos com Pedrocoins, ganhas no obby.
 *
 * Não existe dinheiro de verdade aqui, nem link para fora do site.
 */
@Component({
  selector: 'app-obby-shop-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ObbyAvatar],
  templateUrl: './obby-shop-page.html',
  styleUrl: './obby-shop-page.scss',
})
export class ObbyShopPage {
  private readonly store = inject(ObbyStore);

  protected readonly coins = this.store.coins;
  protected readonly finishReward = FINISH_REWARD;

  /** Cada item vestido no personagem escolhido, para a criança ver antes de comprar. */
  protected readonly sections = computed(() => {
    const look = this.store.selectedCharacter().look;

    return SHOP_SECTIONS.map((section) => ({
      ...section,
      offers: section.items.map((item) => ({ item, preview: { ...look, [item.slot]: item.id } })),
    }));
  });

  protected isOwned(item: WardrobeItem): boolean {
    return this.store.owns(item.id);
  }

  protected canAfford(item: WardrobeItem): boolean {
    return this.coins() >= item.price;
  }

  protected buy(item: WardrobeItem): void {
    this.store.buyItem(item.id);
  }
}
