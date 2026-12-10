import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ObbyAvatar } from '../../components/obby-avatar/obby-avatar';
import { FINISH_REWARD, OBBY_COURSE } from '../../data/obby-course.data';
import { formatRunTime } from '../../rules/format';
import { ObbyStore } from '../../services/obby-store.service';

/** A aba "Obby": as etapas do percurso, o melhor tempo e o botão de testar. */
@Component({
  selector: 'app-obby-home-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ObbyAvatar],
  templateUrl: './obby-home-page.html',
  styleUrl: './obby-home-page.scss',
})
export class ObbyHomePage {
  private readonly store = inject(ObbyStore);

  protected readonly course = OBBY_COURSE;
  protected readonly coinCount = OBBY_COURSE.coins.length;
  protected readonly finishReward = FINISH_REWARD;
  protected readonly character = this.store.selectedCharacter;
  protected readonly finishes = computed(() => this.store.state().finishes);
  protected readonly bestTime = computed(() => {
    const best = this.store.state().bestTimeMs;

    return best === null ? null : formatRunTime(best);
  });
}
