import { HARBOR_EVENTS } from '../data/harbor-events.data';
import type { EventGoal, EventProgress, EventTrigger, HarborEvent, HarborResult, HarborState } from '../models/harbor.model';
import { addDays, startOfWeek, toDayKey } from './calendar';
import { addReward } from './wallet';

/** Segunda-feira em que o rodízio começa com o primeiro evento da lista. */
const ROTATION_START = new Date(2026, 0, 5).getTime();
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export interface ActiveEvent {
  readonly event: HarborEvent;
  readonly instanceId: string;
  readonly endsAt: number;
}

export function activeEvent(now: number): ActiveEvent {
  const weekStart = startOfWeek(now);
  // `round`, e não `floor`: uma semana com horário de verão tem uma hora a mais ou a menos.
  const weekNumber = Math.round((weekStart - ROTATION_START) / WEEK_MS);
  const count = HARBOR_EVENTS.length;
  const event = HARBOR_EVENTS[((weekNumber % count) + count) % count];

  return { event, instanceId: `${event.id}:${toDayKey(weekStart)}`, endsAt: addDays(weekStart, 7) };
}

/** Progresso do evento desta semana; o de uma semana passada não vale mais. */
export function currentEventProgress(state: HarborState, now: number): EventProgress {
  const { instanceId } = activeEvent(now);

  if (state.event?.instanceId === instanceId) {
    return state.event;
  }

  return { instanceId, points: 0, claimedTiers: [] };
}

export function goalMatches(goal: EventGoal, trigger: EventTrigger): boolean {
  switch (goal.kind) {
    case 'deliver-orders':
      return trigger.kind === 'order-delivered';
    case 'build-tasks':
      return trigger.kind === 'task-built';
    case 'merge-chain':
      return trigger.kind === 'merged' && trigger.chainId === goal.chainId;
  }
}

/** Conta 1 ponto no evento da semana quando o que aconteceu é o que ele pede. */
export function recordEventTrigger(state: HarborState, trigger: EventTrigger, now: number): HarborState {
  if (!goalMatches(activeEvent(now).event.goal, trigger)) {
    return state;
  }

  const progress = currentEventProgress(state, now);

  return { ...state, event: { ...progress, points: progress.points + 1 } };
}

export function claimEventTier(state: HarborState, tierIndex: number, now: number): HarborResult {
  const { event } = activeEvent(now);
  const tier = event.tiers[tierIndex];
  const progress = currentEventProgress(state, now);

  if (!tier) {
    return { ok: false, reason: 'not-available' };
  }

  if (progress.claimedTiers.includes(tierIndex)) {
    return { ok: false, reason: 'already-done' };
  }

  if (progress.points < tier.points) {
    return { ok: false, reason: 'locked' };
  }

  return {
    ok: true,
    state: {
      ...state,
      wallet: addReward(state.wallet, tier.reward),
      event: { ...progress, claimedTiers: [...progress.claimedTiers, tierIndex] },
    },
  };
}
