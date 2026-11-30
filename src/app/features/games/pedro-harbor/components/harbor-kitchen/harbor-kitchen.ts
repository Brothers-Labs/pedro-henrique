import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { itemStage } from '../../data/harbor-items.data';
import { findCustomer, findRecipe } from '../../data/harbor-kitchen.data';
import type { Customer, Recipe } from '../../models/harbor.model';
import { countMatching } from '../../rules/board';
import { canCook, orderReward, type OrderReward } from '../../rules/kitchen';
import { HarborStore } from '../../services/harbor-store.service';

interface IngredientView {
  readonly key: string;
  readonly emoji: string;
  readonly name: string;
  readonly isOnBoard: boolean;
}

interface OrderView {
  readonly id: string;
  readonly customer: Customer;
  readonly recipe: Recipe;
  readonly ingredients: readonly IngredientView[];
  readonly reward: OrderReward;
  readonly isReady: boolean;
}

/**
 * A cozinha do porto: os clientes pedem pratos, e cada prato pede itens do
 * tabuleiro. O botão de entregar só acende quando tudo está lá.
 */
@Component({
  selector: 'app-harbor-kitchen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './harbor-kitchen.html',
  styleUrl: './harbor-kitchen.scss',
})
export class HarborKitchen {
  private readonly store = inject(HarborStore);

  protected readonly orders = computed<readonly OrderView[]>(() => {
    const { orders, board } = this.store.state();

    return orders.flatMap((order): OrderView[] => {
      const customer = findCustomer(order.customerId);
      const recipe = findRecipe(order.recipeId);

      if (!customer || !recipe) {
        return [];
      }

      return [
        {
          id: order.id,
          customer,
          recipe,
          ingredients: recipe.ingredients.map((ingredient, position) => ({
            key: `${ingredient.chainId}-${ingredient.level}-${position}`,
            ...itemStage(ingredient),
            isOnBoard: countMatching(board, ingredient) > 0,
          })),
          reward: orderReward(recipe),
          isReady: canCook(board, recipe),
        },
      ];
    });
  });

  protected deliver(orderId: string): void {
    this.store.deliver(orderId);
  }
}
