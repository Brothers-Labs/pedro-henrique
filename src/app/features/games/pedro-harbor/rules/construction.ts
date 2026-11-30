import { findBuildTask, HARBOR_AREAS } from '../data/harbor-areas.data';
import type { BuildTask, HarborResult, HarborState } from '../models/harbor.model';
import { recordEventTrigger } from './events';
import { spend } from './wallet';

export function buildTaskXp(task: BuildTask): number {
  return Math.ceil(task.costInCoins / 10);
}

export function isAreaComplete(builtTaskIds: readonly string[], areaIndex: number): boolean {
  const area = HARBOR_AREAS[areaIndex];

  return area !== undefined && area.tasks.every((task) => builtTaskIds.includes(task.id));
}

/** A primeira área já vem aberta; as outras abrem quando a anterior fica pronta. */
export function isAreaUnlocked(builtTaskIds: readonly string[], areaIndex: number): boolean {
  return areaIndex === 0 || isAreaComplete(builtTaskIds, areaIndex - 1);
}

export function buildTask(state: HarborState, taskId: string, now: number): HarborResult {
  const located = findBuildTask(taskId);

  if (!located) {
    return { ok: false, reason: 'not-available' };
  }

  if (state.builtTaskIds.includes(taskId)) {
    return { ok: false, reason: 'already-done' };
  }

  if (!isAreaUnlocked(state.builtTaskIds, located.areaIndex)) {
    return { ok: false, reason: 'locked' };
  }

  const wallet = spend(state.wallet, 'coins', located.task.costInCoins);

  if (!wallet) {
    return { ok: false, reason: 'not-enough-coins' };
  }

  const built: HarborState = {
    ...state,
    wallet,
    xp: state.xp + buildTaskXp(located.task),
    builtTaskIds: [...state.builtTaskIds, taskId],
    stats: { ...state.stats, tasksBuilt: state.stats.tasksBuilt + 1 },
  };

  return { ok: true, state: recordEventTrigger(built, { kind: 'task-built' }, now) };
}
