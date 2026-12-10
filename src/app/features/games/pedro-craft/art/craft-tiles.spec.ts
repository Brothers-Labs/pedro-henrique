import { MAZE_FIGURES, type MazeFigure, NOTE_DURATIONS, NOTE_LETTERS, type TextureSpec } from '../models/content.model';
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

  describe('lugar do Verity', () => {
    const BORDER = '#5a3a22';
    const BAND_COLOR = '#d8b27a';
    const SCALLOP = '#8a5a32';
    const DOTS = ['#ff3333', '#8a4dff', '#2fbf71'];
    const place = (dots: readonly string[]): ((x: number, y: number) => string) =>
      painted({ pattern: 'panel', colors: ['#f3ece0', BORDER, BAND_COLOR, SCALLOP, ...dots], detail: 'dots', label: null });

    it('pinta a moldura, a faixa larga e a beirada ondulada por dentro', () => {
      const pixel = place(DOTS);

      expect([pixel(0, 0), pixel(15, 15)]).withContext('a moldura').toEqual([BORDER, BORDER]);
      expect([pixel(1, 8), pixel(2, 8), pixel(13, 8), pixel(14, 8)]).withContext('a faixa').toEqual([BAND_COLOR, BAND_COLOR, BAND_COLOR, BAND_COLOR]);
      expect([pixel(3, 3), pixel(5, 3), pixel(12, 5)]).withContext('as ondinhas').toEqual([SCALLOP, SCALLOP, SCALLOP]);
      expect(pixel(4, 3)).withContext('o vão entre as ondinhas').not.toBe(SCALLOP);
    });

    it('pinta três fileiras de três bolinhas, repetindo as cores na ordem', () => {
      const pixel = place(DOTS);

      expect([pixel(4, 4), pixel(7, 4), pixel(10, 4)]).toEqual(DOTS);
      expect([pixel(5, 5), pixel(8, 8), pixel(11, 11)]).toEqual([DOTS[0], DOTS[1], DOTS[2]]);
      expect([pixel(4, 7), pixel(4, 10)]).withContext('a segunda e a terceira fileira continuam a lista').toEqual([DOTS[0], DOTS[0]]);
      expect(pixel(6, 6)).withContext('o meio claro entre as bolinhas').not.toBe(DOTS[0]);
    });

    it('sem cor de bolinha, o meio fica liso', () => {
      const pixel = place([]);

      expect([pixel(4, 4), pixel(7, 7)].includes(BAND_COLOR)).toBeFalse();
      expect([pixel(4, 4), pixel(7, 7)].includes(SCALLOP)).toBeFalse();
    });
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

  describe('notas musicais', () => {
    const BORDER = '#7b5cd6';
    const BODY = '#e02424';
    const MARK = '#2b2350';
    const note = (label: string): ((x: number, y: number) => string) =>
      painted({ pattern: 'panel', colors: ['#f4f0ff', BORDER, BODY, MARK], detail: 'note', label });

    it('pinta a semínima com cabeça cheia e haste na cor da nota, a letra na cor da marca e a moldura do bloco', () => {
      const quarter = note('quarter-c');

      expect([quarter(0, 0), quarter(15, 15)]).withContext('a moldura').toEqual([BORDER, BORDER]);
      expect([quarter(5, 2), quarter(5, 10)]).withContext('a haste').toEqual([BODY, BODY]);
      expect([quarter(3, 12), quarter(4, 12)]).withContext('a cabeça cheia').toEqual([BODY, BODY]);
      expect([quarter(11, 9), quarter(11, 13)]).withContext('o C').toEqual([MARK, MARK]);
      expect(quarter(6, 3)).withContext('sem bandeirinha').not.toBe(BODY);
      expect(quarter(11, 2)).withContext('sem acidente').not.toBe(MARK);
    });

    it('diferencia as figuras: bandeirinha da colcheia, cabeça vazada da mínima, semibreve sem haste e o ponto', () => {
      expect(note('eighth-c')(6, 3)).withContext('a bandeirinha da colcheia').toBe(BODY);
      expect(note('half-c')(3, 12)).withContext('o vão da mínima').not.toBe(BODY);
      expect(note('half-c')(7, 12)).withContext('a mínima sem ponto').not.toBe(BODY);
      expect(note('dotted-half-c')(7, 12)).withContext('o ponto da mínima pontuada').toBe(BODY);
      expect(note('whole-c')(5, 2)).withContext('a semibreve não tem haste').not.toBe(BODY);
      expect(note('whole-c')(2, 6)).withContext('o anel da semibreve').toBe(BODY);
      expect(note('whole-c')(3, 7)).withContext('o vão da semibreve').not.toBe(BODY);
      expect(note('dotted-whole-c')(8, 8)).withContext('o ponto da semibreve pontuada').toBe(BODY);
    });

    it('pinta o sustenido e o bemol em cima da letra', () => {
      const sharp = note('half-f-sharp');
      const flat = note('half-f-flat');

      expect([sharp(11, 1), sharp(13, 1), sharp(12, 2)]).withContext('o sustenido').toEqual([MARK, MARK, MARK]);
      expect(sharp(12, 1)).withContext('o vão do sustenido').not.toBe(MARK);
      expect([flat(11, 1), flat(11, 5), flat(13, 4)]).withContext('o bemol').toEqual([MARK, MARK, MARK]);
      expect(flat(13, 1)).withContext('o bemol só tem a haste à esquerda no alto').not.toBe(MARK);
    });

    it('marca a nota alta com uma barrinha logo acima da letra', () => {
      const high = note('quarter-f-sharp-high');
      const low = note('quarter-f-sharp');

      expect([high(11, 7), high(12, 7), high(13, 7)]).withContext('a barrinha do fá alto').toEqual([MARK, MARK, MARK]);
      expect(low(12, 7)).withContext('o fá baixo não tem barrinha').not.toBe(MARK);
      expect(high(11, 1)).withContext('o sustenido continua no alto').toBe(MARK);
    });

    it('cada nota do quadro tem desenho próprio', () => {
      const labels = NOTE_DURATIONS.flatMap((duration) =>
        NOTE_LETTERS.flatMap((letter) =>
          (letter === 'f' ? ['', '-high'] : ['']).flatMap((octave) => ['', '-sharp', '-flat'].map((accidental) => `${duration}-${letter}${accidental}${octave}`)),
        ),
      );
      const drawings = labels.map((label) => {
        const pixel = note(label);

        return Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, index) => {
          const color = pixel(index % TILE_SIZE, Math.floor(index / TILE_SIZE));

          return color === BODY ? 'o' : color === MARK ? '#' : '.';
        }).join('');
      });

      expect(new Set(drawings).size).toBe(labels.length);
    });
  });

  it('pinta o desenho pixel por pixel exatamente como veio, sem ruído nem moldura', () => {
    const colors = Array.from({ length: TILE_SIZE * TILE_SIZE }, (_, index) => (index % 3 === 0 ? '#e53935' : '#1e63d6'));
    const pixel = painted({ pattern: 'pixels', colors, detail: null, label: null });

    expect([pixel(0, 0), pixel(1, 0), pixel(0, 1), pixel(15, 15)]).toEqual([colors[0], colors[1], colors[16], colors[255]]);
  });

  it('a face com número tem chave própria, e a chave das faces sem número continua a mesma', () => {
    expect(textureKey(band(null))).toBe(`panel|#ef7d1a,${INK},${BAND}|band`);
    expect(textureKey(band('5'))).not.toBe(textureKey(band('50')));
  });
});
