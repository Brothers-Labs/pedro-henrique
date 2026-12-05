import { computed, inject, Injectable, signal } from '@angular/core';

import { GameProgressService } from '../../../../core/services/game-progress.service';
import { HARBOR_GENERATORS } from '../data/harbor-items.data';
import type {
  ConfirmedGemPurchase,
  HarborFailure,
  HarborResult,
  HarborState,
  IngredientChainId,
} from '../models/harbor.model';
import { collectItem, collectReward, moveOnBoard, useGenerator } from '../rules/board-actions';
import { buildTask } from '../rules/construction';
import { nextEnergyInMs, refillEnergy } from '../rules/energy';
import { activeEvent, claimEventTier, currentEventProgress } from '../rules/events';
import { describeReward } from '../rules/format';
import { parseHarborState } from '../rules/harbor-state';
import { deliverOrder } from '../rules/kitchen';
import { levelProgress } from '../rules/level';
import { chooseAvatar, renameProfile } from '../rules/profile';
import { buyOffer, canClaimDailyGift, claimDailyGift, creditGemPurchases } from '../rules/shop';
import { HARBOR_CLOCK, HARBOR_RANDOM } from './harbor-environment';

const STORAGE_KEY = 'pedro-henrique:pedro-harbor:save:v1';

export interface HarborMessage {
  readonly tone: 'success' | 'warning';
  readonly text: string;
}

const FAILURE_MESSAGES: Readonly<Record<HarborFailure, string>> = {
  'no-energy': 'A energia acabou! Ela volta sozinha com o tempo, ou você pega mais na loja.',
  'board-full': 'O tabuleiro está cheio! Junte itens iguais ou entregue pedidos para abrir espaço.',
  locked: 'Isso ainda está trancado. Continue jogando para abrir.',
  'missing-items': 'Ainda faltam ingredientes no tabuleiro.',
  'not-enough-coins': 'Faltam moedas. Entregue pedidos na cozinha para ganhar mais.',
  'not-enough-gems': 'Faltam joias. Elas aparecem nos geradores, nos eventos e na loja.',
  'already-done': 'Isso já foi feito.',
  'not-available': 'Isso não está disponível agora.',
};

/**
 * O porto do Pedro: estado, ações e o que fica guardado no aparelho.
 *
 * As regras são funções puras em `rules/`; aqui elas ganham o relógio, o
 * sorteio, o `localStorage` e a mensagem que a criança vê depois de cada toque.
 */
@Injectable({ providedIn: 'root' })
export class HarborStore {
  private readonly random = inject(HARBOR_RANDOM);
  private readonly clock = inject(HARBOR_CLOCK);
  private readonly siteProgress = inject(GameProgressService);

  private readonly stateSignal = signal<HarborState>(parseHarborState(readStorage(), this.clock(), this.random));
  private readonly nowSignal = signal(this.clock());
  private readonly messageSignal = signal<HarborMessage | null>(null);

  readonly state = this.stateSignal.asReadonly();
  readonly now = this.nowSignal.asReadonly();
  readonly message = this.messageSignal.asReadonly();

  readonly level = computed(() => levelProgress(this.stateSignal().xp));
  readonly nextEnergyInMs = computed(() => nextEnergyInMs(this.stateSignal(), this.nowSignal()));
  readonly activeEvent = computed(() => activeEvent(this.nowSignal()));
  readonly eventProgress = computed(() => currentEventProgress(this.stateSignal(), this.nowSignal()));
  readonly canClaimDailyGift = computed(() => canClaimDailyGift(this.stateSignal(), this.nowSignal()));

  /** Atualiza o relógio da tela e a energia que voltou sozinha. */
  tick(): void {
    const now = this.clock();

    this.nowSignal.set(now);
    this.commit(refillEnergy(this.stateSignal(), now));
  }

  useGenerator(chainId: IngredientChainId): boolean {
    return this.run((state) => useGenerator(state, chainId, this.random));
  }

  move(from: number, to: number): boolean {
    return this.run((state, now) => moveOnBoard(state, from, to, now));
  }

  collect(index: number): boolean {
    const item = this.stateSignal().board[index];
    const reward = item ? collectReward(item) : null;

    return this.run((state) => collectItem(state, index), reward ? `+${describeReward(reward)}!` : undefined);
  }

  deliver(orderId: string): boolean {
    const isDelivered = this.run(
      (state, now) => deliverOrder(state, orderId, this.random, now),
      'Pedido entregue! O cliente adorou.',
    );

    if (isDelivered) {
      this.siteProgress.registerChallenge('pedro-harbor', true);
    }

    return isDelivered;
  }

  build(taskId: string): boolean {
    const isBuilt = this.run((state, now) => buildTask(state, taskId, now), 'Reforma feita! O porto está mais bonito.');

    if (isBuilt) {
      this.siteProgress.registerChallenge('pedro-harbor', true);
    }

    return isBuilt;
  }

  claimEventTier(tierIndex: number): boolean {
    return this.run((state, now) => claimEventTier(state, tierIndex, now), 'Prêmio do evento recebido!');
  }

  buyOffer(offerId: string): boolean {
    return this.run((state, now) => buyOffer(state, offerId, now), 'Compra feita!');
  }

  claimDailyGift(): boolean {
    return this.run((state, now) => claimDailyGift(state, now), 'Presente do dia recebido!');
  }

  rename(name: string): boolean {
    const renamed = renameProfile(this.stateSignal(), name);

    if (renamed) {
      this.commit(renamed);
    }

    return renamed !== null;
  }

  chooseAvatar(avatar: string): void {
    const updated = chooseAvatar(this.stateSignal(), avatar);

    if (updated) {
      this.commit(updated);
    }
  }

  /** Credita as compras em reais já conferidas e devolve quantas joias entraram. */
  creditGemPurchases(purchases: readonly ConfirmedGemPurchase[]): number {
    const { state, creditedGems } = creditGemPurchases(this.stateSignal(), purchases);

    if (creditedGems > 0) {
      this.commit(state);
      this.messageSignal.set({ tone: 'success', text: `Chegaram ${describeReward({ currency: 'gems', amount: creditedGems })} da sua compra!` });
    }

    return creditedGems;
  }

  clearMessage(): void {
    this.messageSignal.set(null);
  }

  private run(action: (state: HarborState, now: number) => HarborResult, successText?: string): boolean {
    const now = this.clock();
    const before = this.stateSignal();
    const result = action(refillEnergy(before, now), now);

    this.nowSignal.set(now);

    if (!result.ok) {
      this.messageSignal.set({ tone: 'warning', text: FAILURE_MESSAGES[result.reason] });
      return false;
    }

    this.commit(result.state);
    this.messageSignal.set(levelUpMessage(before, result.state) ?? (successText ? { tone: 'success', text: successText } : null));

    return true;
  }

  private commit(state: HarborState): void {
    if (state === this.stateSignal()) {
      return;
    }

    this.stateSignal.set(state);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Navegador em modo privado ou sem espaço: o porto vale só para esta visita.
    }
  }
}

/** Subir de nível merece festa, e o gerador que abriu merece ser lembrado. */
function levelUpMessage(before: HarborState, after: HarborState): HarborMessage | null {
  const previousLevel = levelProgress(before.xp).level;
  const level = levelProgress(after.xp).level;

  if (level <= previousLevel) {
    return null;
  }

  const unlocked = HARBOR_GENERATORS.find((generator) => generator.unlockLevel === level);
  const extra = unlocked ? ` Abriu um gerador novo: ${unlocked.name} ${unlocked.emoji}` : '';

  return { tone: 'success', text: `Você chegou ao nível ${level}!${extra}` };
}

function readStorage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
