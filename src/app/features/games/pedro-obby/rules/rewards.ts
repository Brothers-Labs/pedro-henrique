import { FINISH_REWARD } from '../data/obby-course.data';
import type { ObbyState } from '../models/obby.model';

/** Uma moeda pega no caminho vale uma Pedrocoin, guardada na hora. */
export function earnCoins(state: ObbyState, amount: number): ObbyState {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return state;
  }

  return { ...state, coins: state.coins + amount };
}

/** Chegar ao fim paga o prêmio e guarda o melhor tempo. */
export function finishCourse(state: ObbyState, timeMs: number): ObbyState {
  const roundedTime = Math.max(1, Math.round(timeMs));
  const bestTimeMs = state.bestTimeMs === null ? roundedTime : Math.min(state.bestTimeMs, roundedTime);

  return { ...state, coins: state.coins + FINISH_REWARD, bestTimeMs, finishes: state.finishes + 1 };
}
