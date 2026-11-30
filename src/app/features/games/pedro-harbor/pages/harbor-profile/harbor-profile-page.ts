import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { HARBOR_AREAS } from '../../data/harbor-areas.data';
import { isAreaComplete } from '../../rules/construction';
import { formatNumber } from '../../rules/format';
import { HARBOR_AVATARS, MAX_PROFILE_NAME_LENGTH } from '../../rules/profile';
import { HarborStore } from '../../services/harbor-store.service';

interface StatView {
  readonly emoji: string;
  readonly label: string;
  readonly value: string;
}

/** Quem cuida do porto: nome, rosto, nível e o que já foi feito. */
@Component({
  selector: 'app-harbor-profile-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './harbor-profile-page.html',
  styleUrl: './harbor-profile-page.scss',
})
export class HarborProfilePage {
  private readonly store = inject(HarborStore);

  protected readonly avatars = HARBOR_AVATARS;
  protected readonly maxNameLength = MAX_PROFILE_NAME_LENGTH;
  protected readonly profile = computed(() => this.store.state().profile);
  protected readonly level = this.store.level;
  protected readonly nameDraft = signal(this.store.state().profile.name);
  protected readonly nameStatus = signal<'idle' | 'saved' | 'invalid'>('idle');

  protected readonly stats = computed<readonly StatView[]>(() => {
    const { stats, builtTaskIds } = this.store.state();
    const completedAreas = HARBOR_AREAS.filter((_, index) => isAreaComplete(builtTaskIds, index)).length;

    return [
      { emoji: '✨', label: 'Itens juntados', value: formatNumber(stats.merges) },
      { emoji: '🍲', label: 'Pedidos entregues', value: formatNumber(stats.ordersDelivered) },
      { emoji: '🔨', label: 'Reformas feitas', value: formatNumber(stats.tasksBuilt) },
      { emoji: '🎁', label: 'Prêmios coletados', value: formatNumber(stats.itemsCollected) },
      { emoji: '🏝️', label: 'Áreas prontas', value: `${completedAreas} de ${HARBOR_AREAS.length}` },
    ];
  });

  protected updateNameDraft(event: Event): void {
    this.nameDraft.set((event.target as HTMLInputElement).value);
    this.nameStatus.set('idle');
  }

  protected saveName(event: SubmitEvent): void {
    event.preventDefault();
    this.nameStatus.set(this.store.rename(this.nameDraft()) ? 'saved' : 'invalid');
  }

  protected chooseAvatar(avatar: string): void {
    this.store.chooseAvatar(avatar);
  }
}
