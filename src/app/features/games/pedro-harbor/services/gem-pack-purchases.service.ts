import { inject, Injectable } from '@angular/core';

import { ApiClient } from '../../../../core/services/api-client.service';
import { AuthService } from '../../../../core/services/auth.service';
import type { PixOrder } from '../../../plans/pix-order';
import type { ConfirmedGemPurchase, GemPack } from '../models/harbor.model';
import { HarborStore } from './harbor-store.service';

/**
 * Joias do Pedro Harbor pagas em reais por Pix.
 *
 * O pagamento é conferido no servidor (`docs/payments-api.md`). Este serviço
 * monta o pedido com o preço da tabela de pacotes e, com a conta conectada,
 * busca as compras já conferidas para creditar as joias no porto.
 */
@Injectable({ providedIn: 'root' })
export class GemPackPurchases {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);
  private readonly store = inject(HarborStore);

  order(pack: GemPack): PixOrder {
    return {
      product: { type: 'gem-pack', id: pack.id },
      title: `${pack.name} (${pack.gems} joias)`,
      emoji: pack.emoji,
      color: 'blue',
      amountInCents: pack.priceInCents,
      period: null,
      releaseNote: 'as joias aparecem no Pedro Harbor da conta conectada.',
      requiresAccount: true,
    };
  }

  /** Credita as compras já conferidas. Sem servidor ou sem conta, não há o que buscar. */
  async sync(): Promise<void> {
    const accessToken = this.auth.session()?.accessToken;

    if (!this.api.isConfigured || !accessToken) {
      return;
    }

    try {
      const response = await this.api.request({ method: 'GET', path: '/payments/gem-packs', accessToken });

      this.store.creditGemPurchases(parseConfirmedGemPurchases(response));
    } catch (error) {
      // A compra conferida continua no servidor: na próxima abertura da loja, a busca tenta de novo.
      console.warn('Pedro Harbor: não foi possível conferir as compras de joias.', error);
    }
  }
}

/** A resposta do servidor é entrada externa: só passam compras com id e pacote em texto. */
export function parseConfirmedGemPurchases(response: unknown): readonly ConfirmedGemPurchase[] {
  if (
    typeof response !== 'object' ||
    response === null ||
    !('purchases' in response) ||
    !Array.isArray(response.purchases)
  ) {
    throw new Error('Resposta de /payments/gem-packs sem a lista "purchases".');
  }

  const purchases: readonly unknown[] = response.purchases;

  return purchases.flatMap((purchase): ConfirmedGemPurchase[] => {
    if (typeof purchase !== 'object' || purchase === null) {
      return [];
    }

    const { id, productId } = purchase as Readonly<Record<string, unknown>>;

    return typeof id === 'string' && id !== '' && typeof productId === 'string' ? [{ id, productId }] : [];
  });
}
