import { MAZE_FIGURES, type MazeFigure, type TextureSpec } from '../models/content.model';
import { paintTile, textureKey, TILE_SIZE } from './craft-tiles';

const INK = '#1f1f1f';
const BAND = '#f4f1e8';

function painted(spec: TextureSpec): (x: number, y: number) => string {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('canvas 2D indisponível no navegador dos testes');
  }

  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  paintTile(context, spec);

  return (x, y) => {
    const [red, green, blue] = context.getImageData(x, y, 1, 1).data;

    return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
  };
}

const band = (label: string | null): TextureSpec => ({ pattern: 'panel', colors: ['#ef7d1a', INK, BAND], detail: 'band', label });

describe('Faces pintadas do PedroCraft', () => {
  it('pinta o número da TNT gigante na faixa, centralizado', () => {
    const five = painted(band('5'));
    const fiveHundred = painted(band('500'));

    // "5" tem 3 pixels de largura: começa na coluna 6; a primeira linha do algarismo é cheia.
    expect([five(6, 6), five(7, 6), five(8, 6)]).toEqual([INK, INK, INK]);
    expect(five(5, 6)).withContext('a faixa em volta do número').toBe(BAND);
    // "500" tem 11 pixels: começa na coluna 2; o meio do "0" é vazado.
    expect(fiveHundred(2, 6)).toBe(INK);
    expect(fiveHundred(7, 8)).withContext('o furo do primeiro zero').toBe(BAND);
  });

  it('desenha o símbolo de radiação: a bolinha no meio e o vão entre as pás', () => {
    const radiation = painted({ pattern: 'panel', colors: ['#f2c418', INK, INK], detail: 'radiation', label: null });

    expect(radiation(7, 7)).toBe(INK);
    expect(radiation(7, 3)).withContext('a pá de cima').toBe(INK);
    expect(radiation(11, 5)).withContext('o vão entre a pá de cima e a da direita').not.toBe(INK);
  });

  it('pinta a letra grande do bloco do alfabeto, em pixels dobrados e centralizada', () => {
    const letterA = painted({ pattern: 'panel', colors: ['#f7f7f7', '#d6d6d6', INK], detail: 'letter', label: 'A' });

    // A letra tem 10 × 14 pixels: começa na coluna 3 e na linha 1.
    expect([letterA(5, 1), letterA(10, 2)]).withContext('o alto do "A"').toEqual([INK, INK]);
    expect([letterA(3, 7), letterA(12, 8)]).withContext('a trave do meio, de ponta a ponta').toEqual([INK, INK]);
    expect(letterA(3, 1)).withContext('o canto vazio ao lado do alto').not.toBe(INK);
    expect(letterA(7, 4)).withContext('o furo de dentro do "A"').not.toBe(INK);
  });

  it('tem desenho para todas as letras de A a Z, e cada uma é diferente das outras', () => {
    const drawings = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => {
      const pixel = painted({ pattern: 'panel', colors: ['#f7f7f7', '#d6d6d6', INK], detail: 'letter', label: letter });

      return Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, index) => (pixel(index % TILE_SIZE, Math.floor(index / TILE_SIZE)) === INK ? '#' : '.')).join('');
    });

    drawings.forEach((drawing, index) => expect(drawing).withContext(String(index)).toContain('#'));
    expect(new Set(drawings).size).toBe(26);
  });

  describe('personagens da Maze Maker', () => {
    const BORDER = '#34344a';
    const BODY = '#e8323c';
    const MARK = '#3f48cc';
    const figure = (label: MazeFigure): ((x: number, y: number) => string) =>
      painted({ pattern: 'panel', colors: ['#1c1c26', BORDER, BODY, MARK], detail: 'figure', label });

    it('pinta o coração com o número na cor da marca e mantém a moldura do bloco', () => {
      const heart = figure('heart');

      expect([heart(0, 0), heart(15, 15)]).withContext('a moldura').toEqual([BORDER, BORDER]);
      expect([heart(8, 5), heart(7, 6), heart(8, 10)]).withContext('o 1 no meio do coração').toEqual([MARK, MARK, MARK]);
      expect([heart(1, 5), heart(14, 5)]).withContext('os lados do coração').toEqual([BODY, BODY]);
      expect(heart(7, 3)).withContext('o vão entre as duas curvas do coração').not.toBe(BODY);
    });

    it('tem desenho para cada personagem, com corpo e marca, e cada um é diferente dos outros', () => {
      const drawings = MAZE_FIGURES.map((label) => {
        const pixel = figure(label);

        return Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, index) => {
          const color = pixel(index % TILE_SIZE, Math.floor(index / TILE_SIZE));

          return color === BODY ? 'o' : color === MARK ? '#' : '.';
        }).join('');
      });

      drawings.forEach((drawing, index) => {
        expect(drawing).withContext(`${MAZE_FIGURES[index]}: corpo`).toContain('o');
        expect(drawing).withContext(`${MAZE_FIGURES[index]}: marca`).toContain('#');
      });
      expect(new Set(drawings).size).toBe(MAZE_FIGURES.length);
    });
  });

  it('a face com número tem chave própria, e a chave das faces sem número continua a mesma', () => {
    expect(textureKey(band(null))).toBe(`panel|#ef7d1a,${INK},${BAND}|band`);
    expect(textureKey(band('5'))).not.toBe(textureKey(band('50')));
  });
});
