/** Cadeias que saem dos geradores e vão para a cozinha. */
export type IngredientChainId = 'fish' | 'garden' | 'bakery' | 'orchard';

/** O que a criança junta no jogo: cada recurso tem a sua cadeia de itens para coletar. */
export type Currency = 'coins' | 'energy' | 'gems';

export type ChainId = IngredientChainId | Currency;

/** Um item no tabuleiro: de qual cadeia é e em que degrau dela está (começa em 1). */
export interface BoardItem {
  readonly chainId: ChainId;
  readonly level: number;
}

export interface IngredientItem extends BoardItem {
  readonly chainId: IngredientChainId;
}

export type BoardCell = BoardItem | null;

/** O tabuleiro em ordem de leitura: linha por linha, da esquerda para a direita. */
export type Board = readonly BoardCell[];

export interface ItemStage {
  readonly name: string;
  readonly emoji: string;
}

/**
 * Uma escada de itens: dois iguais viram o degrau seguinte.
 *
 * As cadeias de recurso, quando tocadas, viram moedas, energia ou joias; as de
 * ingrediente só servem para juntar e entregar na cozinha.
 */
export type ItemChain =
  | {
      readonly kind: 'ingredient';
      readonly id: IngredientChainId;
      readonly label: string;
      readonly stages: readonly ItemStage[];
    }
  | {
      readonly kind: 'reward';
      readonly id: Currency;
      readonly label: string;
      readonly stages: readonly ItemStage[];
      /** Quanto cada degrau vale ao ser coletado, na mesma ordem de `stages`. */
      readonly values: readonly number[];
    };

export interface HarborGenerator {
  readonly chainId: IngredientChainId;
  readonly name: string;
  readonly emoji: string;
  readonly unlockLevel: number;
}

export interface Wallet {
  readonly coins: number;
  readonly energy: number;
  readonly gems: number;
}

export interface Reward {
  readonly currency: Currency;
  readonly amount: number;
}

export interface Customer {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
}

export interface Recipe {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly ingredients: readonly IngredientItem[];
  readonly unlockLevel: number;
}

export interface KitchenOrder {
  readonly id: string;
  readonly customerId: string;
  readonly recipeId: string;
}

export interface BuildTask {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly costInCoins: number;
}

export interface HarborArea {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly description: string;
  readonly tasks: readonly BuildTask[];
}

/** O que faz a barra de um evento andar. */
export type EventGoal =
  | { readonly kind: 'deliver-orders' }
  | { readonly kind: 'merge-chain'; readonly chainId: IngredientChainId }
  | { readonly kind: 'build-tasks' };

/** Algo que aconteceu no porto e que pode contar ponto no evento da semana. */
export type EventTrigger =
  | { readonly kind: 'order-delivered' }
  | { readonly kind: 'merged'; readonly chainId: ChainId }
  | { readonly kind: 'task-built' };

export interface EventTier {
  readonly points: number;
  readonly reward: Reward;
}

export interface HarborEvent {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly description: string;
  readonly goal: EventGoal;
  readonly tiers: readonly EventTier[];
}

/** O evento da semana em andamento: `instanceId` muda a cada semana, e a barra recomeça. */
export interface EventProgress {
  readonly instanceId: string;
  readonly points: number;
  readonly claimedTiers: readonly number[];
}

export type ShopGrant =
  | { readonly kind: 'currency'; readonly reward: Reward }
  | { readonly kind: 'item'; readonly item: IngredientItem };

export interface ShopOffer {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly price: { readonly currency: 'coins' | 'gems'; readonly amount: number };
  readonly grant: ShopGrant;
  /** O preço dobra a cada compra no mesmo dia e volta ao normal no dia seguinte. */
  readonly doublesEachPurchase: boolean;
}

/** Quantas vezes cada oferta foi comprada no dia, para o preço que vai dobrando. */
export interface ShopPurchasesOfDay {
  readonly day: string;
  readonly countByOfferId: Readonly<Record<string, number>>;
}

/** Pacote de joias pago em reais, por Pix, com conferência no servidor. */
export interface GemPack {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly gems: number;
  readonly priceInCents: number;
}

/** Compra de joias já conferida no servidor. */
export interface ConfirmedGemPurchase {
  readonly id: string;
  readonly productId: string;
}

export interface HarborProfile {
  readonly name: string;
  readonly avatar: string;
}

export interface HarborStats {
  readonly merges: number;
  readonly ordersDelivered: number;
  readonly tasksBuilt: number;
  readonly itemsCollected: number;
}

/** Tudo o que o porto guarda no aparelho. É um JSON pronto para ir a um servidor. */
export interface HarborState {
  readonly version: 1;
  readonly board: Board;
  readonly wallet: Wallet;
  /** Hora da última recarga de energia contada, em milissegundos. */
  readonly energyUpdatedAt: number;
  readonly xp: number;
  readonly orders: readonly KitchenOrder[];
  readonly nextOrderNumber: number;
  readonly builtTaskIds: readonly string[];
  readonly event: EventProgress | null;
  readonly profile: HarborProfile;
  readonly stats: HarborStats;
  /** Dia (`AAAA-MM-DD`, no fuso do aparelho) do último presente diário pego. */
  readonly lastDailyGiftDay: string | null;
  readonly shopPurchases: ShopPurchasesOfDay | null;
  /** Compras em reais já creditadas: a mesma compra nunca entra duas vezes. */
  readonly creditedPurchaseIds: readonly string[];
}

export type HarborFailure =
  | 'no-energy'
  | 'board-full'
  | 'locked'
  | 'missing-items'
  | 'not-enough-coins'
  | 'not-enough-gems'
  | 'already-done'
  | 'not-available';

/** Resultado de uma ação no porto: o estado novo ou o motivo de não ter acontecido. */
export type HarborResult =
  | { readonly ok: true; readonly state: HarborState }
  | { readonly ok: false; readonly reason: HarborFailure };
