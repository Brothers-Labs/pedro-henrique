import { TILE_SIZE } from '../art/craft-tiles';
import type { PixelGrid } from '../models/custom-block.model';

/**
 * O quadro de 16 × 16 pixels de "Criar bloco", como funções puras.
 *
 * Toda mudança devolve um quadro novo; quando nada muda, devolve o mesmo
 * quadro. É isso que deixa o histórico ignorar um toque que não pintou nada.
 */

/** O mesmo tamanho das faces do atlas: o desenho vai para o jogo pixel por pixel. */
export const GRID_SIZE = TILE_SIZE;

export const GRID_PIXELS = GRID_SIZE * GRID_SIZE;

export interface GridPoint {
  readonly x: number;
  readonly y: number;
}

const HEX_COLOR = /^#[0-9a-f]{6}$/;

/** Cor `#rrggbb` em minúsculas: assim `#FF0000` e `#ff0000` contam como a mesma cor no balde. */
export function isGridColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

/** Confere um quadro vindo de fora (o aparelho): 256 cores válidas, nada a mais. */
export function isPixelGrid(value: unknown): value is PixelGrid {
  return Array.isArray(value) && value.length === GRID_PIXELS && value.every(isGridColor);
}

export function createGrid(color: string): PixelGrid {
  return Array.from({ length: GRID_PIXELS }, () => color);
}

export function isInsideGrid({ x, y }: GridPoint): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < GRID_SIZE && y < GRID_SIZE;
}

export function colorAt(grid: PixelGrid, point: GridPoint): string | null {
  return isInsideGrid(point) ? grid[point.y * GRID_SIZE + point.x] : null;
}

export function paintPixel(grid: PixelGrid, point: GridPoint, color: string): PixelGrid {
  return paintPixels(grid, [point], color);
}

/**
 * Pinta a linha reta entre dois pontos.
 *
 * O dedo rápido pula quadradinhos entre um movimento e outro; ligar os pontos
 * deixa o traço contínuo, como a criança desenhou.
 */
export function paintLine(grid: PixelGrid, from: GridPoint, to: GridPoint, color: string): PixelGrid {
  // A linha só anda de quadradinho em quadradinho: uma ponta fora do quadro (ou quebrada) nunca terminaria o laço.
  if (!isInsideGrid(from) || !isInsideGrid(to)) {
    return paintPixel(grid, to, color);
  }

  return paintPixels(grid, linePoints(from, to), color);
}

/**
 * O balde: pinta a área contínua da mesma cor do ponto tocado, andando só
 * para cima, baixo, esquerda e direita — na diagonal a tinta não vaza, como
 * no Paint.
 */
export function fillArea(grid: PixelGrid, start: GridPoint, color: string): PixelGrid {
  const target = colorAt(grid, start);

  if (target === null || target === color) {
    return grid;
  }

  const filled = new Set<number>();
  const pending: GridPoint[] = [start];

  for (let point = pending.pop(); point !== undefined; point = pending.pop()) {
    const index = point.y * GRID_SIZE + point.x;

    if (filled.has(index) || colorAt(grid, point) !== target) {
      continue;
    }

    filled.add(index);
    pending.push(
      { x: point.x + 1, y: point.y },
      { x: point.x - 1, y: point.y },
      { x: point.x, y: point.y + 1 },
      { x: point.x, y: point.y - 1 },
    );
  }

  return grid.map((current, index) => (filled.has(index) ? color : current));
}

/** A cor que mais aparece: a cor do bloco no mapa visto de cima. */
export function mostUsedColor(grid: PixelGrid): string {
  const counts = new Map<string, number>();
  let best = grid[0];

  for (const color of grid) {
    const count = (counts.get(color) ?? 0) + 1;

    counts.set(color, count);

    if (count > (counts.get(best) ?? 0)) {
      best = color;
    }
  }

  return best;
}

function paintPixels(grid: PixelGrid, points: readonly GridPoint[], color: string): PixelGrid {
  const changes = points.filter((point) => {
    const current = colorAt(grid, point);

    return current !== null && current !== color;
  });

  if (changes.length === 0) {
    return grid;
  }

  const painted = new Set(changes.map(({ x, y }) => y * GRID_SIZE + x));

  return grid.map((current, index) => (painted.has(index) ? color : current));
}

/** Bresenham: os quadradinhos que a linha reta atravessa, das duas pontas incluídas. */
function linePoints(from: GridPoint, to: GridPoint): readonly GridPoint[] {
  const points: GridPoint[] = [];
  const deltaX = Math.abs(to.x - from.x);
  const deltaY = -Math.abs(to.y - from.y);
  const stepX = from.x < to.x ? 1 : -1;
  const stepY = from.y < to.y ? 1 : -1;
  let error = deltaX + deltaY;
  let { x, y } = from;

  for (;;) {
    points.push({ x, y });

    if (x === to.x && y === to.y) {
      return points;
    }

    const doubled = error * 2;

    if (doubled >= deltaY) {
      error += deltaY;
      x += stepX;
    }

    if (doubled <= deltaX) {
      error += deltaX;
      y += stepY;
    }
  }
}
