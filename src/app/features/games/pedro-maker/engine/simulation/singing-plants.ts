import { TILE_SIZE } from '../../config/physics.config';
import type { LevelObject } from '../../models/level.model';

/**
 * A canção das Plantas Cantoras, composta para o Pedro Maker: graus da escala
 * da trilha do tema (0 é a nota mais grave), para combinar com a música da fase.
 */
export const SINGING_PLANT_MELODY: readonly number[] = [0, 2, 4, 2, 5, 4, 2, 0, 1, 3, 5, 3, 4, 2, 1, 0];

/**
 * Cada pedaço desse tanto que o herói anda perto delas é uma nota: andando, a
 * música segue no ritmo dos passos; parado, ela espera.
 */
export const SINGING_PLANT_STRIDE = TILE_SIZE * 0.75;

/** Até onde as plantas ouvem o herói: umas quatro colunas para cada lado e a altura de um pulo. */
const HEARING_RANGE_X = TILE_SIZE * 4;
const HEARING_RANGE_Y = TILE_SIZE * 3;

/** Planta Cantora: fica para fora da terra, não morde e canta com o herói andando perto. */
export interface SingingPlant {
  readonly id: number;
  /** Pés da planta: `x` no centro da célula, `y` no chão dela. */
  readonly x: number;
  readonly y: number;
  /** Quando cantou a última nota, para a tela abrir a boca; `null` antes da primeira. */
  sangAt: number | null;
}

export interface SingingPlantHost {
  /** Uma nota da canção, em grau da escala da trilha, como o bloco musical. */
  playNote(degree: number): void;
}

/**
 * O coral das Plantas Cantoras. As que ouvem o herói cantam juntas a mesma
 * nota, e a canção é uma só para a fase inteira: segue de onde parou quando
 * ele chega perto de outro grupo de plantas.
 */
export class SingingPlantSystem {
  readonly plants: SingingPlant[] = [];

  private nextNote = 0;
  private walked = 0;
  private previousPlayerX: number | null = null;

  constructor(
    objects: readonly LevelObject[],
    private readonly host: SingingPlantHost,
  ) {
    for (const object of objects) {
      if (object.type === 'singing-plant') {
        this.plants.push({ id: this.plants.length + 1, x: (object.x + 0.5) * TILE_SIZE, y: (object.y + 1) * TILE_SIZE, sangAt: null });
      }
    }
  }

  update(now: number, playerX: number, playerY: number): void {
    const step = this.previousPlayerX === null ? 0 : Math.abs(playerX - this.previousPlayerX);

    this.previousPlayerX = playerX;

    const listeners = this.plants.filter((plant) => isHeard(plant, playerX, playerY));

    if (listeners.length === 0) {
      return;
    }

    this.walked += step;

    if (this.walked < SINGING_PLANT_STRIDE) {
      return;
    }

    // Um passo grande, como a saída de um cano, vale uma nota só: a canção nunca pula notas.
    this.walked = 0;
    this.host.playNote(SINGING_PLANT_MELODY[this.nextNote]);
    this.nextNote = (this.nextNote + 1) % SINGING_PLANT_MELODY.length;

    for (const plant of listeners) {
      plant.sangAt = now;
    }
  }
}

function isHeard(plant: SingingPlant, playerX: number, playerY: number): boolean {
  return Math.abs(plant.x - playerX) < HEARING_RANGE_X && Math.abs(plant.y - TILE_SIZE / 2 - playerY) < HEARING_RANGE_Y;
}
