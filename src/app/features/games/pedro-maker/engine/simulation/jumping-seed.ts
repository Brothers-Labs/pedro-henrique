import { COLLISION, type TileGrid } from './tile-grid';

/**
 * A Semente Saltitante foge duas vezes antes de deixar o herói pegá-la. Cada
 * pulo cai num chão a poucos blocos de distância e quase na mesma altura, para
 * a criança ver para onde ela foi e conseguir alcançar.
 */
export const JUMPING_SEED = {
  hopsBeforeCaught: 2,
  prizeCoins: 10,
  minHopCells: 3,
  maxHopCells: 7,
  /** Quantas células acima ou abaixo da altura de agora a semente aceita pousar. */
  maxRiseCells: 2,
} as const;

export interface SeedLanding {
  readonly cellX: number;
  readonly cellY: number;
}

/** Fonte dos sorteios: a da partida, para a mesma fase repetir os mesmos pulos. */
export interface SeedRandom {
  next(): number;
}

/**
 * Para onde a semente pula, saindo da célula (`fromCellX`, `fromCellY`): uma
 * célula vazia com algo em que pisar logo abaixo. O lado e a distância são
 * sorteados; se nenhum chão servir, devolve `null` e a semente fica.
 */
export function seedLanding(grid: TileGrid, fromCellX: number, fromCellY: number, random: SeedRandom): SeedLanding | null {
  const direction = random.next() < 0.5 ? -1 : 1;
  const distances = hopDistances(random);

  for (const side of [direction, -direction]) {
    for (const distance of distances) {
      const cellY = landingRow(grid, fromCellX + side * distance, fromCellY);

      if (cellY !== null) {
        return { cellX: fromCellX + side * distance, cellY };
      }
    }
  }

  return null;
}

/** As distâncias possíveis, começando por uma sorteada e dando a volta nas outras. */
function hopDistances(random: SeedRandom): readonly number[] {
  const { minHopCells, maxHopCells } = JUMPING_SEED;
  const count = maxHopCells - minHopCells + 1;
  const first = Math.floor(random.next() * count);

  return Array.from({ length: count }, (_, index) => minHopCells + ((first + index) % count));
}

/** A primeira célula vazia, de cima para baixo, que tem chão embaixo, perto da altura de partida. */
function landingRow(grid: TileGrid, cellX: number, fromCellY: number): number | null {
  for (let cellY = fromCellY - JUMPING_SEED.maxRiseCells; cellY <= fromCellY + JUMPING_SEED.maxRiseCells; cellY += 1) {
    const isFree = grid.contains(cellX, cellY) && grid.collisionAt(cellX, cellY) === COLLISION.empty;

    if (isFree && grid.collisionAt(cellX, cellY + 1) !== COLLISION.empty) {
      return cellY;
    }
  }

  return null;
}
