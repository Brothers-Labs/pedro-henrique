import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { AvatarLook } from '../../models/obby.model';
import { AVATAR_GRID_HEIGHT, AVATAR_GRID_WIDTH, AVATAR_TOP, avatarParts } from '../../rules/avatar-parts';

/** Margem em volta do boneco, para o contorno não ser cortado. */
const PADDING = 0.6;

/**
 * O boneco de blocos em SVG, usado nas telas fora do obby.
 *
 * As peças vêm de `avatarParts`, as mesmas que o canvas do obby desenha.
 * É só imagem: quem usa o boneco dá o nome a ele no texto ao lado.
 */
@Component({
  selector: 'app-obby-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.viewBox]="viewBox" aria-hidden="true" focusable="false">
      @for (part of parts(); track $index) {
        <rect
          [attr.x]="part.x"
          [attr.y]="part.y"
          [attr.width]="part.width"
          [attr.height]="part.height"
          [attr.fill]="part.color"
          stroke="#2a2350"
          stroke-width="0.35"
          stroke-linejoin="round"
        />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-block;
      inline-size: 100%;
      max-inline-size: var(--avatar-size, 6rem);
    }

    svg {
      display: block;
      inline-size: 100%;
      block-size: auto;
    }
  `,
})
export class ObbyAvatar {
  readonly look = input.required<AvatarLook>();

  protected readonly parts = computed(() => avatarParts(this.look()));
  protected readonly viewBox = [
    -PADDING,
    AVATAR_TOP - PADDING,
    AVATAR_GRID_WIDTH + PADDING * 2,
    AVATAR_GRID_HEIGHT - AVATAR_TOP + PADDING * 2,
  ].join(' ');
}
