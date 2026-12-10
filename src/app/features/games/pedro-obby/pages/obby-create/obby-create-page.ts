import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ObbyAvatar } from '../../components/obby-avatar/obby-avatar';
import { DEFAULT_LOOK, itemsForSlot, WARDROBE_SLOTS } from '../../data/obby-wardrobe.data';
import type { AvatarLook, WardrobeItem, WardrobeSlot } from '../../models/obby.model';
import { MAX_NAME_LENGTH } from '../../rules/characters';
import { ObbyStore } from '../../services/obby-store.service';

/**
 * "Criar personagem": monta o boneco de blocos parte por parte e salva com um nome.
 *
 * O que ainda não foi comprado aparece com cadeado e o preço, para a criança
 * saber o que pode ganhar no obby.
 */
@Component({
  selector: 'app-obby-create-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ObbyAvatar],
  templateUrl: './obby-create-page.html',
  styleUrl: './obby-create-page.scss',
})
export class ObbyCreatePage {
  private readonly store = inject(ObbyStore);
  private readonly router = inject(Router);

  protected readonly slots = WARDROBE_SLOTS.map((info) => ({ ...info, items: itemsForSlot(info.slot) }));
  protected readonly maxNameLength = MAX_NAME_LENGTH;
  protected readonly name = signal('');
  protected readonly look = signal<AvatarLook>(DEFAULT_LOOK);

  protected isOwned(item: WardrobeItem): boolean {
    return this.store.owns(item.id);
  }

  protected isChosen(slot: WardrobeSlot, item: WardrobeItem): boolean {
    return this.look()[slot] === item.id;
  }

  protected choose(slot: WardrobeSlot, item: WardrobeItem): void {
    this.look.update((look) => ({ ...look, [slot]: item.id }));
  }

  protected updateName(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.name.set(event.target.value);
    }
  }

  protected save(event: Event): void {
    event.preventDefault();

    if (this.store.createCharacter(this.name(), this.look())) {
      void this.router.navigate(['/jogos/pedro-obby/personagens']);
    }
  }
}
