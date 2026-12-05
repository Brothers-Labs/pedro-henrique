import {
  colorAt,
  createGrid,
  fillArea,
  GRID_PIXELS,
  GRID_SIZE,
  isPixelGrid,
  mostUsedColor,
  paintLine,
  paintPixel,
} from './pixel-grid';

const WHITE = '#ffffff';
const RED = '#ff0000';
const BLUE = '#0000ff';

describe('Quadro de pixels do Criar bloco', () => {
  it('nasce com 16 × 16 pixels da mesma cor', () => {
    const grid = createGrid(WHITE);

    expect(grid.length).toBe(GRID_PIXELS);
    expect(GRID_SIZE).toBe(16);
    expect(grid.every((color) => color === WHITE)).toBeTrue();
  });

  it('pinta um pixel sem mexer no quadro de antes', () => {
    const grid = createGrid(WHITE);
    const painted = paintPixel(grid, { x: 3, y: 2 }, RED);

    expect(colorAt(painted, { x: 3, y: 2 })).toBe(RED);
    expect(colorAt(grid, { x: 3, y: 2 })).withContext('o quadro antigo fica como estava').toBe(WHITE);
    expect(painted.filter((color) => color === RED).length).toBe(1);
  });

  it('devolve o mesmo quadro quando nada muda: fora do quadro ou com a mesma cor', () => {
    const grid = createGrid(WHITE);

    expect(paintPixel(grid, { x: 16, y: 0 }, RED)).toBe(grid);
    expect(paintPixel(grid, { x: -1, y: 4 }, RED)).toBe(grid);
    expect(paintPixel(grid, { x: 1.5, y: 4 }, RED)).toBe(grid);
    expect(paintPixel(grid, { x: 0, y: 0 }, WHITE)).toBe(grid);
    expect(colorAt(grid, { x: 20, y: 20 })).toBeNull();
  });

  it('liga os pontos do traço rápido numa linha sem buracos', () => {
    const line = paintLine(createGrid(WHITE), { x: 0, y: 0 }, { x: 15, y: 0 }, RED);
    const diagonal = paintLine(createGrid(WHITE), { x: 0, y: 0 }, { x: 5, y: 5 }, RED);
    const reverse = paintLine(createGrid(WHITE), { x: 5, y: 2 }, { x: 1, y: 2 }, RED);

    expect(line.slice(0, GRID_SIZE).every((color) => color === RED)).toBeTrue();
    expect(Array.from({ length: 6 }, (_, step) => colorAt(diagonal, { x: step, y: step }))).toEqual(Array<string>(6).fill(RED));
    expect(reverse.filter((color) => color === RED).length).toBe(5);
  });

  it('com uma ponta fora do quadro, pinta só o ponto que cabe', () => {
    const grid = paintLine(createGrid(WHITE), { x: -3, y: 0 }, { x: 2, y: 2 }, RED);

    expect(grid.filter((color) => color === RED).length).toBe(1);
    expect(colorAt(grid, { x: 2, y: 2 })).toBe(RED);
  });

  describe('balde', () => {
    it('enche a área da mesma cor e para na borda de outra cor', () => {
      // Uma parede vermelha na coluna 4 separa a esquerda da direita.
      const walled = paintLine(createGrid(WHITE), { x: 4, y: 0 }, { x: 4, y: 15 }, RED);
      const filled = fillArea(walled, { x: 0, y: 0 }, BLUE);

      expect(filled.filter((color) => color === BLUE).length).toBe(4 * GRID_SIZE);
      expect(colorAt(filled, { x: 5, y: 0 })).withContext('do outro lado da parede').toBe(WHITE);
      expect(colorAt(filled, { x: 4, y: 7 })).withContext('a parede').toBe(RED);
    });

    it('não vaza pela diagonal', () => {
      // Um quadradinho fechado por pixels nos quatro lados, com as quinas abertas.
      let grid = createGrid(WHITE);

      for (const point of [{ x: 5, y: 4 }, { x: 4, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 6 }]) {
        grid = paintPixel(grid, point, RED);
      }

      const filled = fillArea(grid, { x: 5, y: 5 }, BLUE);

      expect(filled.filter((color) => color === BLUE).length).toBe(1);
    });

    it('não muda nada ao encher com a mesma cor ou fora do quadro', () => {
      const grid = createGrid(WHITE);

      expect(fillArea(grid, { x: 0, y: 0 }, WHITE)).toBe(grid);
      expect(fillArea(grid, { x: 99, y: 0 }, RED)).toBe(grid);
    });

    it('enche o quadro inteiro quando tudo é da mesma cor', () => {
      expect(fillArea(createGrid(WHITE), { x: 8, y: 8 }, RED).every((color) => color === RED)).toBeTrue();
    });
  });

  it('acha a cor que mais aparece, para o mapa visto de cima', () => {
    const grid = paintLine(paintLine(createGrid(WHITE), { x: 0, y: 0 }, { x: 15, y: 15 }, RED), { x: 0, y: 3 }, { x: 15, y: 3 }, BLUE);

    expect(mostUsedColor(grid)).toBe(WHITE);
    expect(mostUsedColor(fillArea(grid, { x: 0, y: 15 }, RED))).toBe(RED);
  });

  it('confere o quadro que veio de fora', () => {
    expect(isPixelGrid(createGrid(WHITE))).toBeTrue();
    expect(isPixelGrid(createGrid(WHITE).slice(1))).withContext('faltando um pixel').toBeFalse();
    expect(isPixelGrid([...createGrid(WHITE).slice(1), '#FFFFFF'])).withContext('cor em maiúsculas').toBeFalse();
    expect(isPixelGrid([...createGrid(WHITE).slice(1), 'red'])).withContext('cor por nome').toBeFalse();
    expect(isPixelGrid([...createGrid(WHITE).slice(1), 7])).withContext('número no lugar da cor').toBeFalse();
    expect(isPixelGrid('#ffffff')).toBeFalse();
    expect(isPixelGrid(null)).toBeFalse();
  });
});
