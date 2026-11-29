import { floodFill, parseHexColor, type PixelBuffer, type RgbaColor } from './flood-fill';

const WHITE: RgbaColor = { red: 255, green: 255, blue: 255, alpha: 255 };
const BLACK: RgbaColor = { red: 0, green: 0, blue: 0, alpha: 255 };
const RED: RgbaColor = { red: 255, green: 0, blue: 0, alpha: 255 };

/** Imagem a partir de um desenho em texto: `#` é preto, `.` é branco. */
function bufferFrom(rows: readonly string[]): PixelBuffer {
  const width = rows[0].length;
  const data = new Uint8ClampedArray(width * rows.length * 4);

  rows.forEach((row, y) =>
    [...row].forEach((cell, x) => {
      const color = cell === '#' ? BLACK : WHITE;
      data.set([color.red, color.green, color.blue, color.alpha], (y * width + x) * 4);
    }),
  );

  return { data, width, height: rows.length };
}

/** Desenho em texto de volta: `r` marca os pixels vermelhos. */
function render(buffer: PixelBuffer): string[] {
  return Array.from({ length: buffer.height }, (_, y) =>
    Array.from({ length: buffer.width }, (_, x) => {
      const offset = (y * buffer.width + x) * 4;
      const [red, green] = [buffer.data[offset], buffer.data[offset + 1]];

      if (red === 255 && green === 0) {
        return 'r';
      }

      return red === 0 ? '#' : '.';
    }).join(''),
  );
}

describe('parseHexColor', () => {
  it('lê #rrggbb com alfa cheio, sem ligar para maiúsculas', () => {
    expect(parseHexColor('#FF4f9A')).toEqual({ red: 255, green: 79, blue: 154, alpha: 255 });
  });

  it('recusa outros formatos em vez de pintar uma cor errada', () => {
    expect(() => parseHexColor('red')).toThrowError(/#rrggbb/);
    expect(() => parseHexColor('#fff')).toThrowError(/#rrggbb/);
  });
});

describe('floodFill', () => {
  it('pinta só o lado de dentro de um contorno fechado', () => {
    const buffer = bufferFrom([
      '.......',
      '.#####.',
      '.#...#.',
      '.#...#.',
      '.#####.',
      '.......',
    ]);

    expect(floodFill(buffer, 3, 2, RED, 0)).toBe(6);
    expect(render(buffer)).toEqual([
      '.......',
      '.#####.',
      '.#rrr#.',
      '.#rrr#.',
      '.#####.',
      '.......',
    ]);
  });

  it('contorna obstáculos e chega a reentrâncias de cima e de baixo', () => {
    const buffer = bufferFrom([
      '.#...',
      '.#.#.',
      '...#.',
      '####.',
    ]);

    expect(floodFill(buffer, 0, 0, RED, 0)).toBe(12);
    expect(render(buffer)).toEqual([
      'r#rrr',
      'r#r#r',
      'rrr#r',
      '####r',
    ]);
  });

  it('não pinta na diagonal: o traço de canto fecha a área', () => {
    const buffer = bufferFrom([
      '.#',
      '#.',
    ]);

    expect(floodFill(buffer, 0, 0, RED, 0)).toBe(1);
    expect(render(buffer)).toEqual(['r#', '#.']);
  });

  it('com tolerância, também pinta os tons de borda parecidos com o alvo', () => {
    const buffer = bufferFrom(['...']);
    buffer.data.set([230, 230, 230, 255], 4);

    expect(floodFill(buffer, 0, 0, RED, 0)).toBe(1);

    const tolerant = bufferFrom(['...']);
    tolerant.data.set([230, 230, 230, 255], 4);

    expect(floodFill(tolerant, 0, 0, RED, 48)).toBe(3);
  });

  it('termina mesmo quando a cor nova está dentro da tolerância do alvo', () => {
    const buffer = bufferFrom(['....', '....']);
    const almostWhite: RgbaColor = { red: 250, green: 250, blue: 250, alpha: 255 };

    expect(floodFill(buffer, 1, 1, almostWhite, 48)).toBe(8);
  });

  it('não faz nada quando a área já tem a cor escolhida', () => {
    const buffer = bufferFrom(['...']);

    expect(floodFill(buffer, 1, 0, WHITE, 48)).toBe(0);
  });

  it('ignora toques fora da folha e arredonda coordenadas quebradas', () => {
    const buffer = bufferFrom(['..', '..']);

    expect(floodFill(buffer, -1, 0, RED, 0)).toBe(0);
    expect(floodFill(buffer, 0, 2, RED, 0)).toBe(0);
    expect(floodFill(buffer, 1.9, 1.2, RED, 0)).toBe(4);
  });
});
