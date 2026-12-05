import type { HarborState } from '../models/harbor.model';

/** Até aqui a energia volta sozinha; o que vem de compras e prêmios pode passar disso. */
export const MAX_ENERGY = 100;
export const ENERGY_REFILL_MS = 2 * 60_000;

/** Soma a energia que voltou desde a última conta. */
export function refillEnergy(state: HarborState, now: number): HarborState {
  const { energy } = state.wallet;

  // Relógio do aparelho voltou no tempo, ou a energia já está cheia: a conta recomeça agora.
  if (now < state.energyUpdatedAt || energy >= MAX_ENERGY) {
    return state.energyUpdatedAt === now ? state : { ...state, energyUpdatedAt: now };
  }

  const refills = Math.floor((now - state.energyUpdatedAt) / ENERGY_REFILL_MS);

  if (refills === 0) {
    return state;
  }

  const refilledEnergy = Math.min(MAX_ENERGY, energy + refills);

  return {
    ...state,
    wallet: { ...state.wallet, energy: refilledEnergy },
    energyUpdatedAt: refilledEnergy >= MAX_ENERGY ? now : state.energyUpdatedAt + refills * ENERGY_REFILL_MS,
  };
}

/** Milissegundos até o próximo ponto de energia, ou `null` com a energia cheia. */
export function nextEnergyInMs(state: HarborState, now: number): number | null {
  if (state.wallet.energy >= MAX_ENERGY) {
    return null;
  }

  const elapsed = Math.max(0, now - state.energyUpdatedAt);

  return ENERGY_REFILL_MS - (elapsed % ENERGY_REFILL_MS);
}
