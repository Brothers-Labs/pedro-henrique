import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { HARBOR_AREAS } from '../../data/harbor-areas.data';
import type { BuildTask, HarborArea } from '../../models/harbor.model';
import { buildTaskXp, isAreaUnlocked } from '../../rules/construction';
import { HarborStore } from '../../services/harbor-store.service';

interface TaskView {
  readonly task: BuildTask;
  readonly xp: number;
  readonly isBuilt: boolean;
  readonly canAfford: boolean;
}

interface AreaView {
  readonly area: HarborArea;
  readonly isUnlocked: boolean;
  readonly builtCount: number;
  readonly tasks: readonly TaskView[];
}

/** As reformas do porto, área por área, pagas com as moedas da cozinha. */
@Component({
  selector: 'app-harbor-build-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './harbor-build-page.html',
  styleUrl: './harbor-build-page.scss',
})
export class HarborBuildPage {
  private readonly store = inject(HarborStore);

  protected readonly areas = computed<readonly AreaView[]>(() => {
    const { builtTaskIds, wallet } = this.store.state();

    return HARBOR_AREAS.map((area, areaIndex) => {
      const tasks = area.tasks.map((task) => ({
        task,
        xp: buildTaskXp(task),
        isBuilt: builtTaskIds.includes(task.id),
        canAfford: wallet.coins >= task.costInCoins,
      }));

      return {
        area,
        isUnlocked: isAreaUnlocked(builtTaskIds, areaIndex),
        builtCount: tasks.filter((view) => view.isBuilt).length,
        tasks,
      };
    });
  });

  protected build(taskId: string): void {
    this.store.build(taskId);
  }
}
