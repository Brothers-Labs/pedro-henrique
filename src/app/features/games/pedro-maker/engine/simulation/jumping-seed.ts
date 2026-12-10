import { COLLISION, type TerrainMaterial, type TileGrid } from './tile-grid';

/**
 * A Semente Saltitante foge duas vezes antes de deixar o herói pegá-la. Cada
 * pulo cai num chão a poucos blocos de distância e quase na mesma altura, para
 * a criança ver para onde ela foi e conseguir alcançar. Pega, ela transforma o
 * chão ao lado do herói.
 */
export const JUMPING_SEED = {
  hopsBeforeCaught: 2,
  prizeCoins: 10,
  minHopCells: 3,
  maxHopCells: 7,
  /** Quantas células acima ou abaixo da altura de agora a semente aceita pousar. */
  maxRiseCells: 2,
  /** Colunas transformadas para cada lado de onde a semente foi pega. */
  transformReachCells: 3,
  /** Linhas transformadas acima da linha do chão, para pegar também os degraus e as paredes perto. */
  transformRowsAbove: 3,
  /** Linhas transformadas da linha do chão para baixo. */
  transformRowsBelow: 3,
} as const;

/**
 * O que cada chão vira quando a semente é pega ao lado dele: uma roda, para
 * pegar outra semente no mesmo lugar mudar de novo. Só troca o desenho e o
 * jeito de pisar (o gelo escorrega); todos são firmes, então ninguém fica
 * preso nem cai. Cano, tábuas, nuvens e a ponte ficam como estão: o formato
 * deles faz parte do caminho da fase.
 */
export const SEED_TRANSFORMATIONS: Readonly<Partial<Record<TerrainMaterial, TerrainMaterial>>> = {
  ground: 'sand',
  sand: 'ice',
  ice: 'stone',
  stone: 'wood',
  wood: 'rainbow-block',
  'rainbow-block': 'ground',
  'desert-mountain': 'ground',
};

/** Faixa de colunas que a semente transformou, para a tela redesenhar só esse pedaço. */
export interface TransformedSpan {
  readonly fromCellX: number;
  readonly toCellX: number;
  /** A célula de cima de cada coluna que mudou, onde a tela solta o brilho. */
  readonly surfaceCells: readonly SeedLanding[];
}

/**
 * Transforma o chão ao redor da célula onde a semente foi pega (`cellX`,
 * `cellY`, a célula vazia logo acima do chão). Devolve o que mudou, ou `null`
 * se não havia nenhum chão que a semente saiba transformar.
 */
export function transformGroundAround(grid: TileGrid, cellX: number, cellY: number): TransformedSpan | null {
  const { transformReachCells, transformRowsAbove, transformRowsBelow } = JUMPING_SEED;
  const groundRow = cellY + 1;
  const surfaceCells: SeedLanding[] = [];
  let fromCellX = Number.POSITIVE_INFINITY;
  let toCellX = Number.NEGATIVE_INFINITY;

  for (let column = cellX - transformReachCells; column <= cellX + transformReachCells; column += 1) {
    let surface: SeedLanding | null = null;

    for (let row = groundRow - transformRowsAbove; row <= groundRow + transformRowsBelow; row += 1) {
      const material = grid.materialAt(column, row);
      const next = material ? SEED_TRANSFORMATIONS[material] : undefined;

      if (!next) {
        continue;
      }

      grid.setMaterial(column, row, next);
      surface ??= { cellX: column, cellY: row };
    }

    if (surface) {
      surfaceCells.push(surface);
      fromCellX = Math.min(fromCellX, column);
      toCellX = Math.max(toCellX, column);
    }
  }

  return surfaceCells.length > 0 ? { fromCellX, toCellX, surfaceCells } : null;
}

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
