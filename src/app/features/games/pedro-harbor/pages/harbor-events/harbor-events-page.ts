import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import type { EventTier } from '../../models/harbor.model';
import { describeRemainingTime, describeRewardWithEmoji } from '../../rules/format';
import { HarborStore } from '../../services/harbor-store.service';

type TierStatus = 'claimed' | 'ready' | 'locked';

interface TierView {
  readonly index: number;
  readonly tier: EventTier;
  readonly rewardText: string;
  readonly status: TierStatus;
  readonly missingPoints: number;
}

/** O evento da semana: a barra de pontos e os prêmios de cada degrau. */
@Component({
  selector: 'app-harbor-events-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './harbor-events-page.html',
  styleUrl: './harbor-events-page.scss',
})
export class HarborEventsPage {
  private readonly store = inject(HarborStore);

  protected readonly event = computed(() => this.store.activeEvent().event);
  protected readonly points = computed(() => this.store.eventProgress().points);
  protected readonly goalPoints = computed(() => this.event().tiers.at(-1)?.points ?? 0);
  protected readonly remaining = computed(() =>
    describeRemainingTime(this.store.activeEvent().endsAt - this.store.now()),
  );

  protected readonly tiers = computed<readonly TierView[]>(() => {
    const { points, claimedTiers } = this.store.eventProgress();

    return this.event().tiers.map((tier, index) => ({
      index,
      tier,
      rewardText: describeRewardWithEmoji(tier.reward),
      status: claimedTiers.includes(index) ? 'claimed' : points >= tier.points ? 'ready' : 'locked',
      missingPoints: Math.max(0, tier.points - points),
    }));
  });

  protected claim(tierIndex: number): void {
    this.store.claimEventTier(tierIndex);
  }
}
