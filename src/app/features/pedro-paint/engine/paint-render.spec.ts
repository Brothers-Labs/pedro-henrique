import { PAPER_COLOR } from '../../../core/data/drawing.data';
import { PAINT_ERASER_RATIO, SPRAY_DOTS_PER_POINT } from '../data/paint.data';
import type { ImageMark, PaintMark, ShapeMark, ShapeTool, SprayMark } from '../models/paint.model';
import {
  createSeededRandom,
  mirrorMark,
  mirrorPoint,
  paintPaintMarks,
  pickColorAt,
  rainbowColorAt,
  sprayDotsAt,
  strokeColorFor,
  strokeSizeFor,
} from './paint-render';

const WIDTH = 120;
const HEIGHT = 80;

function createContext(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  return canvas.getContext('2d', { willReadFrequently: true })!;
}

function pixelAt(context: CanvasRenderingContext2D, x: number, y: number): readonly number[] {
  return [...context.getImageData(x, y, 1, 1).data];
}

const RED = [255, 0, 0, 255];
const WHITE = [255, 255, 255, 255];

describe('paintPaintMarks', () => {
  it('começa sempre do papel branco', () => {
    const context = createContext();
    context.fillStyle = '#000000';
    context.fillRect(0, 0, WIDTH, HEIGHT);

    paintPaintMarks(context, [], WIDTH, HEIGHT);

    expect(pixelAt(context, 60, 40)).toEqual(WHITE);
  });

  it('pinta traço, figura cheia e contorno onde devem estar', () => {
    const context = createContext();
    const marks: readonly PaintMark[] = [
      { kind: 'traco', tool: 'pincel', color: '#ff0000', size: 6, points: [{ x: 10, y: 10 }, { x: 30, y: 10 }] },
      { kind: 'forma', shape: 'retangulo', color: '#ff0000', size: 2, isFilled: true, from: { x: 50, y: 50 }, to: { x: 70, y: 70 } },
      { kind: 'forma', shape: 'circulo', color: '#ff0000', size: 4, isFilled: false, from: { x: 80, y: 10 }, to: { x: 110, y: 40 } },
    ];

    paintPaintMarks(context, marks, WIDTH, HEIGHT);

    expect(pixelAt(context, 20, 10)).toEqual(RED);
    expect(pixelAt(context, 60, 60)).toEqual(RED);
    // O círculo só de contorno deixa o meio branco.
    expect(pixelAt(context, 95, 25)).toEqual(WHITE);
    expect(pixelAt(context, 95, 10)).toEqual(RED);
  });

  it('a linha desenha entre os dois pontos e ignora "cheio"', () => {
    const context = createContext();

    paintPaintMarks(
      context,
      [{ kind: 'forma', shape: 'linha', color: '#ff0000', size: 4, isFilled: true, from: { x: 0, y: 40 }, to: { x: 120, y: 40 } }],
      WIDTH,
      HEIGHT,
    );

    expect(pixelAt(context, 60, 40)).toEqual(RED);
    expect(pixelAt(context, 60, 20)).toEqual(WHITE);
  });

  it('o balde enche a área fechada sem vazar para fora', () => {
    const context = createContext();
    const marks: readonly PaintMark[] = [
      { kind: 'forma', shape: 'retangulo', color: '#000000', size: 4, isFilled: false, from: { x: 20, y: 20 }, to: { x: 60, y: 60 } },
      { kind: 'balde', color: '#ff0000', point: { x: 40, y: 40 } },
    ];

    paintPaintMarks(context, marks, WIDTH, HEIGHT);

    expect(pixelAt(context, 40, 40)).toEqual(RED);
    expect(pixelAt(context, 90, 40)).toEqual(WHITE);
  });

  it('a borracha pinta com a cor do papel por cima da tinta', () => {
    const context = createContext();
    const marks: readonly PaintMark[] = [
      { kind: 'balde', color: '#ff0000', point: { x: 1, y: 1 } },
      { kind: 'traco', tool: 'borracha', color: PAPER_COLOR, size: 10, points: [{ x: 60, y: 40 }] },
    ];

    paintPaintMarks(context, marks, WIDTH, HEIGHT);

    expect(pixelAt(context, 60, 40)).toEqual(WHITE);
    expect(pixelAt(context, 5, 5)).toEqual(RED);
  });

  it('redesenhar o mesmo spray produz exatamente os mesmos pixels', () => {
    const spray: SprayMark = {
      kind: 'spray',
      color: '#ff0000',
      size: 14,
      seed: 7,
      points: [{ x: 40, y: 40 }, { x: 50, y: 42 }],
    };
    const first = createContext();
    const second = createContext();

    paintPaintMarks(first, [spray], WIDTH, HEIGHT);
    paintPaintMarks(second, [spray], WIDTH, HEIGHT);

    expect(first.getImageData(0, 0, WIDTH, HEIGHT).data).toEqual(second.getImageData(0, 0, WIDTH, HEIGHT).data);
  });

  it('pinta o arco-íris e o carimbo sem erro', () => {
    const context = createContext();

    paintPaintMarks(
      context,
      [
        { kind: 'traco', tool: 'arco-iris', color: '#ff0000', size: 8, points: [{ x: 10, y: 70 }, { x: 40, y: 70 }, { x: 70, y: 70 }] },
        { kind: 'carimbo', emoji: '⭐', size: 30, point: { x: 100, y: 60 } },
      ],
      WIDTH,
      HEIGHT,
    );

    expect(pixelAt(context, 40, 70)).not.toEqual(WHITE);
  });
});

describe('formas novas', () => {
  const closedShapes: readonly ShapeTool[] = ['oval', 'triangulo', 'estrela', 'coracao', 'pentagono', 'hexagono'];
  const shapeMark = (shape: ShapeTool, isFilled: boolean): ShapeMark => ({
    kind: 'forma',
    shape,
    color: '#ff0000',
    size: 2,
    isFilled,
    from: { x: 20, y: 10 },
    to: { x: 100, y: 70 },
  });

  for (const shape of closedShapes) {
    it(`${shape}: cheia pinta o meio, e só de contorno deixa o meio branco`, () => {
      const filled = createContext();
      const outlined = createContext();

      paintPaintMarks(filled, [shapeMark(shape, true)], WIDTH, HEIGHT);
      paintPaintMarks(outlined, [shapeMark(shape, false)], WIDTH, HEIGHT);

      expect(pixelAt(filled, 60, 45)).withContext('meio da cheia').toEqual(RED);
      expect(pixelAt(outlined, 60, 45)).withContext('meio do contorno').toEqual(WHITE);
      expect(pixelAt(filled, 2, 2)).withContext('fora da caixa').toEqual(WHITE);
    });
  }

  it('o triângulo retângulo tem o canto reto embaixo de onde o dedo começou', () => {
    const context = createContext();

    paintPaintMarks(context, [shapeMark('triangulo-retangulo', true)], WIDTH, HEIGHT);

    expect(pixelAt(context, 24, 66)).withContext('perto do canto reto').toEqual(RED);
    expect(pixelAt(context, 96, 14)).withContext('o canto vazio do outro lado').toEqual(WHITE);
  });

  it('o círculo sai redondo mesmo arrastando comprido, e o oval estica junto', () => {
    const circle = createContext();
    const oval = createContext();
    const wide = (shape: ShapeTool): ShapeMark => ({ ...shapeMark(shape, true), from: { x: 0, y: 20 }, to: { x: 120, y: 60 } });

    paintPaintMarks(circle, [wide('circulo')], WIDTH, HEIGHT);
    paintPaintMarks(oval, [wide('oval')], WIDTH, HEIGHT);

    expect(pixelAt(circle, 60, 40)).toEqual(RED);
    expect(pixelAt(circle, 10, 40)).withContext('a ponta que só o oval alcança').toEqual(WHITE);
    expect(pixelAt(oval, 10, 40)).toEqual(RED);
  });
});

describe('imagem colada', () => {
  const image: ImageMark = { kind: 'imagem', src: 'data:image/png;base64,AAAA', x: 10, y: 10, width: 30, height: 20 };

  function redSquare(): HTMLCanvasElement {
    const source = document.createElement('canvas');
    source.width = 4;
    source.height = 4;
    const context = source.getContext('2d')!;
    context.fillStyle = '#ff0000';
    context.fillRect(0, 0, 4, 4);

    return source;
  }

  it('pinta a imagem já carregada no lugar e no tamanho da marca', () => {
    const context = createContext();
    const source = redSquare();

    paintPaintMarks(context, [image], WIDTH, HEIGHT, (src) => (src === image.src ? source : null));

    expect(pixelAt(context, 25, 20)).toEqual(RED);
    expect(pixelAt(context, 50, 20)).toEqual(WHITE);
  });

  it('enquanto a imagem não carrega, o resto do quadro aparece mesmo assim', () => {
    const context = createContext();

    paintPaintMarks(context, [image, { kind: 'balde', color: '#ff0000', point: { x: 100, y: 70 } }], WIDTH, HEIGHT);

    expect(pixelAt(context, 100, 70)).toEqual(RED);
  });

  it('no espelho, a imagem troca de lado sem virar ao contrário', () => {
    expect(mirrorMark(image, 100)).toEqual({ ...image, x: 60 });
  });
});

describe('copiar cor', () => {
  it('pega a cor do ponto tocado, e o toque na borda não sai da folha', () => {
    const context = createContext();

    paintPaintMarks(context, [{ kind: 'forma', shape: 'retangulo', color: '#12b886', size: 2, isFilled: true, from: { x: 0, y: 0 }, to: { x: 30, y: 30 } }], WIDTH, HEIGHT);

    expect(pickColorAt(context, { x: 10, y: 10 })).toBe('#12b886');
    expect(pickColorAt(context, { x: 90, y: 60 })).toBe('#ffffff');
    expect(pickColorAt(context, { x: -5, y: -5 })).toBe('#12b886');
    expect(pickColorAt(context, { x: WIDTH + 10, y: HEIGHT + 10 })).toBe('#ffffff');
  });
});

describe('ferramentas do Pedro Paint', () => {
  it('o lápis é fino, a borracha é larga e o pincel segue a espessura escolhida', () => {
    expect(strokeSizeFor('lapis', 28)).toBeLessThan(28);
    expect(strokeSizeFor('lapis', 1)).toBe(2);
    expect(strokeSizeFor('borracha', 14)).toBe(14 * PAINT_ERASER_RATIO);
    expect(strokeSizeFor('pincel', 14)).toBe(14);
    expect(strokeSizeFor('arco-iris', 14)).toBe(14);
  });

  it('só a borracha troca a cor pela do papel', () => {
    expect(strokeColorFor('borracha', '#ff0000')).toBe(PAPER_COLOR);
    expect(strokeColorFor('pincel', '#ff0000')).toBe('#ff0000');
  });

  it('o arco-íris dá a volta nas cores', () => {
    expect(rainbowColorAt(0)).toBe('hsl(0, 90%, 55%)');
    expect(rainbowColorAt(40)).toBe(rainbowColorAt(0));
    expect(rainbowColorAt(1)).not.toBe(rainbowColorAt(0));
  });
});

describe('espelho', () => {
  it('reflete o ponto no meio da folha', () => {
    expect(mirrorPoint({ x: 10, y: 5 }, 100)).toEqual({ x: 90, y: 5 });
  });

  it('reflete todos os tipos de marca, e o spray ganha outra semente', () => {
    const shape: ShapeMark = {
      kind: 'forma',
      shape: 'linha',
      color: '#ff0000',
      size: 4,
      isFilled: false,
      from: { x: 0, y: 0 },
      to: { x: 20, y: 10 },
    };

    expect(mirrorMark(shape, 100)).toEqual({ ...shape, from: { x: 100, y: 0 }, to: { x: 80, y: 10 } });
    expect(mirrorMark({ kind: 'balde', color: '#ff0000', point: { x: 30, y: 1 } }, 100)).toEqual({
      kind: 'balde',
      color: '#ff0000',
      point: { x: 70, y: 1 },
    });
    expect(mirrorMark({ kind: 'carimbo', emoji: '⭐', size: 9, point: { x: 1, y: 1 } }, 100)).toEqual({
      kind: 'carimbo',
      emoji: '⭐',
      size: 9,
      point: { x: 99, y: 1 },
    });
    expect(
      mirrorMark({ kind: 'traco', tool: 'pincel', color: '#ff0000', size: 4, points: [{ x: 25, y: 3 }] }, 100),
    ).toEqual({ kind: 'traco', tool: 'pincel', color: '#ff0000', size: 4, points: [{ x: 75, y: 3 }] });
    expect(
      mirrorMark({ kind: 'spray', color: '#ff0000', size: 4, seed: 10, points: [{ x: 25, y: 3 }] }, 100),
    ).toEqual({ kind: 'spray', color: '#ff0000', size: 4, seed: 11, points: [{ x: 75, y: 3 }] });
  });
});

describe('spray', () => {
  it('o gerador com semente repete a sequência e fica entre 0 e 1', () => {
    const first = createSeededRandom(123);
    const second = createSeededRandom(123);
    const values = Array.from({ length: 50 }, () => first());

    expect(values).toEqual(Array.from({ length: 50 }, () => second()));
    expect(values.every((value) => value >= 0 && value < 1)).toBeTrue();
    expect(createSeededRandom(124)()).not.toBe(values[0]);
  });

  it('espalha os pontinhos dentro do raio, diferentes a cada ponto do rastro', () => {
    const center = { x: 50, y: 50 };
    const dots = sprayDotsAt(center, 9, 0, 20);

    expect(dots.length).toBe(SPRAY_DOTS_PER_POINT);
    expect(dots.every((dot) => Math.hypot(dot.x - center.x, dot.y - center.y) <= 20)).toBeTrue();
    expect(sprayDotsAt(center, 9, 1, 20)).not.toEqual(dots);
    expect(sprayDotsAt(center, 9, 0, 20)).toEqual(dots);
  });
});
