import { GRAVITY } from '../../config/physics.config';
import { MUSHROOM_POWER_UPS } from '../../models/level.model';
import type { Collectible } from './collectibles';
import { cellOf } from './tile-grid';

/** Uns dois blocos de altura: o cogumelo quica bem à vista, mais baixo que o goomba. */
export const MUSHROOM_HOP_VELOCITY = 560;

export interface NoteHopHost {
  /** Toca o bloco musical da célula, se houver um ali; `false` quando não há. */
  bounceItemOnNote(cellX: number, cellY: number, now: number): boolean;
}

interface Hop {
  /** Altura em que o cogumelo estava parado: é ali que ele pousa de volta. */
  readonly restY: number;
  velocityY: number;
  /** Último passo em que o cogumelo ainda estava na fase. */
  seenAtStep: number;
}

/**
 * Cogumelos que quicam no bloco musical.
 *
 * O cogumelo não tem corpo físico (veja `CollectibleSystem`): o pulo é só
 * subir e descer até a altura de onde saiu. Ao pousar, se o bloco musical
 * continua embaixo, ele quica de novo e toca a nota outra vez.
 */
export class NoteHopSystem {
  private readonly hops = new Map<number, Hop>();
  private step = 0;

  constructor(private readonly host: NoteHopHost) {}

  update(items: readonly Collectible[], deltaMs: number, now: number): void {
    const seconds = deltaMs / 1000;

    this.step += 1;

    for (const item of items) {
      if (!isMushroom(item)) {
        continue;
      }

      const hop = this.hops.get(item.id);

      if (!hop) {
        this.startHop(item, now);
        continue;
      }

      hop.seenAtStep = this.step;
      hop.velocityY += GRAVITY * seconds;
      item.y += hop.velocityY * seconds;

      if (item.y >= hop.restY) {
        item.y = hop.restY;
        this.hops.delete(item.id);
        this.startHop(item, now);
      }
    }

    this.forgetCollected();
  }

  private startHop(item: Collectible, now: number): void {
    if (this.host.bounceItemOnNote(cellOf(item.x), cellOf(item.y) + 1, now)) {
      this.hops.set(item.id, { restY: item.y, velocityY: -MUSHROOM_HOP_VELOCITY, seenAtStep: this.step });
    }
  }

  /** Cogumelo pego no meio do pulo não volta: o pulo dele é esquecido. */
  private forgetCollected(): void {
    for (const [id, hop] of this.hops) {
      if (hop.seenAtStep !== this.step) {
        this.hops.delete(id);
      }
    }
  }
}

function isMushroom(item: Collectible): boolean {
  return item.kind === 'power-up' && item.powerUp !== undefined && MUSHROOM_POWER_UPS.has(item.powerUp);
}
