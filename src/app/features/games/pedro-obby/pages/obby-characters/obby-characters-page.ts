import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ObbyAvatar } from '../../components/obby-avatar/obby-avatar';
import type { ObbyCharacter } from '../../models/obby.model';
import { MAX_CHARACTERS } from '../../rules/characters';
import { ObbyStore } from '../../services/obby-store.service';

/** "Personagens": os bonecos salvos, para escolher com qual testar o obby ou apagar. */
@Component({
  selector: 'app-obby-characters-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ObbyAvatar],
  templateUrl: './obby-characters-page.html',
  styleUrl: './obby-characters-page.scss',
})
export class ObbyCharactersPage {
  private readonly store = inject(ObbyStore);

  protected readonly maxCharacters = MAX_CHARACTERS;
  protected readonly characters = this.store.characters;
  protected readonly selectedId = computed(() => this.store.selectedCharacter().id);

  protected choose(character: ObbyCharacter): void {
    this.store.selectCharacter(character.id);
  }

  protected remove(character: ObbyCharacter): void {
    this.store.deleteCharacter(character.id);
  }
}
