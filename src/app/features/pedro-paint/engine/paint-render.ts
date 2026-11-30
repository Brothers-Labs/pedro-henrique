import { PAPER_COLOR } from '../../../core/data/drawing.data';
import type { DrawingPoint } from '../../../core/models/drawing.model';
import { clearPaper, paintDot, paintMark, paintSegment } from './drawing.logic';
import {
  FILL_TOLERANCE,
  PAINT_ERASER_RATIO,
  PENCIL_SIZE_RATIO,
  RAINBOW_HUE_STEP,
  SPRAY_DOTS_PER_POINT,
  SPRAY_RADIUS_RATIO,
} from '../data/paint.data';
import type {
  FillMark,
  FreehandTool,
  ImageMark,
  PaintMark,
  ShapeMark,
  SprayMark,
  StrokeMark,
} from '../models/paint.model';
import { floodFill, parseHexColor } from './flood-fill';
import { traceShape } from './paint-shapes';

/**
 * Pintura das marcas do Pedro Paint no canvas.
 *
 * Os rastros são pintados ponto a ponto tanto durante o arrasto quanto ao
 * redesenhar a folha depois de um desfazer: é o mesmo código nos dois
 * caminhos, então desfazer nunca muda o que já estava pintado.
 */

/** Rastro que cresce enquanto o dedo arrasta. */
export type FreehandMark = StrokeMark | SprayMark;

/**
 * Onde a pintura acha a imagem já carregada de uma marca colada.
 *
 * Carregar imagem é assíncrono e pintar não: quem cola ou recupera o
 * rascunho carrega antes e só então pede para pintar.
 */
export type PaintImageLookup = (src: string) => CanvasImageSource | null;

const NO_IMAGES: PaintImageLookup = () => null;

/** Redesenha a folha inteira a partir das marcas guardadas. */
export function paintPaintMarks(
  context: CanvasRenderingContext2D,
  marks: readonly PaintMark[],
  width: number,
  height: number,
  images: PaintImageLookup = NO_IMAGES,
): void {
  clearPaper(context, width, height);

  for (const mark of marks) {
    paintPaintMark(context, mark, images);
  }
}

export function paintPaintMark(
  context: CanvasRenderingContext2D,
  mark: PaintMark,
  images: PaintImageLookup = NO_IMAGES,
): void {
  switch (mark.kind) {
    case 'traco':
    case 'spray':
      mark.points.forEach((_, index) => paintFreehandPoint(context, mark, index));
      return;
    case 'forma':
      paintShape(context, mark);
      return;
    case 'balde':
      paintFill(context, mark);
      return;
    case 'carimbo':
      paintMark(context, mark);
      return;
    case 'imagem':
      paintImage(context, mark, images);
      return;
  }
}

/** Pinta só o ponto `index` do rastro — o pedaço novo de cada movimento. */
export function paintFreehandPoint(
  context: CanvasRenderingContext2D,
  mark: FreehandMark,
  index: number,
): void {
  const point = mark.points[index];

  if (!point) {
    return;
  }

  if (mark.kind === 'spray') {
    paintSprayBurst(context, mark, point, index);
    return;
  }

  const color = mark.tool === 'arco-iris' ? rainbowColorAt(index) : mark.color;
  const previous = mark.points[index - 1];

  if (!previous) {
    paintDot(context, point, color, mark.size);
    return;
  }

  paintSegment(context, previous, point, color, mark.size);
}

export function paintShape(context: CanvasRenderingContext2D, mark: ShapeMark): void {
  context.save();
  context.strokeStyle = mark.color;
  context.fillStyle = mark.color;
  context.lineWidth = mark.size;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  traceShape(context, mark);

  if (mark.isFilled && mark.shape !== 'linha') {
    context.fill();
  } else {
    context.stroke();
  }

  context.restore();
}

/** Espessura real de cada ferramenta a partir da espessura escolhida. */
export function strokeSizeFor(tool: FreehandTool, size: number): number {
  if (tool === 'lapis') {
    return Math.max(2, Math.round(size * PENCIL_SIZE_RATIO));
  }

  if (tool === 'borracha') {
    return Math.round(size * PAINT_ERASER_RATIO);
  }

  return size;
}

/** Cor com que a ferramenta pinta: a borracha pinta com a cor do papel. */
export function strokeColorFor(tool: FreehandTool, color: string): string {
  return tool === 'borracha' ? PAPER_COLOR : color;
}

/** Cor do pincel arco-íris no ponto `index`: dá a volta no círculo das cores. */
export function rainbowColorAt(index: number): string {
  return `hsl(${(index * RAINBOW_HUE_STEP) % 360}, 90%, 55%)`;
}

/** Ponto refletido no espelho do meio da folha. */
export function mirrorPoint(point: DrawingPoint, width: number): DrawingPoint {
  return { x: width - point.x, y: point.y };
}

/**
 * A mesma marca do outro lado do espelho.
 *
 * O spray ganha outra semente: com a mesma, os dois lados teriam a nuvem
 * idêntica deslocada, e não refletida — fica com cara de carimbo.
 */
export function mirrorMark(mark: PaintMark, width: number): PaintMark {
  const reflect = (point: DrawingPoint): DrawingPoint => mirrorPoint(point, width);

  switch (mark.kind) {
    case 'traco':
      return { ...mark, points: mark.points.map(reflect) };
    case 'spray':
      return { ...mark, seed: mark.seed + 1, points: mark.points.map(reflect) };
    case 'forma':
      return { ...mark, from: reflect(mark.from), to: reflect(mark.to) };
    case 'balde':
    case 'carimbo':
      return { ...mark, point: reflect(mark.point) };
    case 'imagem':
      // A imagem não é desenhada ao contrário: só troca de lado, como um adesivo.
      return { ...mark, x: width - mark.x - mark.width };
  }
}

/** Cor da folha no ponto tocado, em `#rrggbb`, para o conta-gotas. */
export function pickColorAt(context: CanvasRenderingContext2D, point: DrawingPoint): string {
  const x = clampToCanvas(point.x, context.canvas.width);
  const y = clampToCanvas(point.y, context.canvas.height);
  const [red, green, blue] = context.getImageData(x, y, 1, 1).data;

  return `#${[red, green, blue].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

function clampToCanvas(value: number, size: number): number {
  return Math.min(size - 1, Math.max(0, Math.floor(value)));
}

function paintImage(context: CanvasRenderingContext2D, mark: ImageMark, images: PaintImageLookup): void {
  const image = images(mark.src);

  // Ainda carregando: quem carrega a imagem pede outra pintura quando ela chega.
  if (image) {
    context.drawImage(image, mark.x, mark.y, mark.width, mark.height);
  }
}

/**
 * Gerador pseudoaleatório com semente (mulberry32).
 *
 * `Math.random` daria uma nuvem diferente a cada redesenho; com semente, o
 * spray de antes de um desfazer é idêntico ao de depois.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;

    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * Pontinhos de um ponto do spray.
 *
 * Cada ponto tem a própria semente, derivada da semente do rastro: assim
 * dá para pintar o ponto novo sem refazer os anteriores.
 */
export function sprayDotsAt(
  point: DrawingPoint,
  seed: number,
  index: number,
  radius: number,
): readonly DrawingPoint[] {
  const random = createSeededRandom(seed + Math.imul(index + 1, 0x9e3779b1));

  return Array.from({ length: SPRAY_DOTS_PER_POINT }, () => {
    const angle = random() * Math.PI * 2;
    // A raiz espalha os pontos por igual no disco, em vez de amontoar no centro.
    const distance = Math.sqrt(random()) * radius;

    return { x: point.x + Math.cos(angle) * distance, y: point.y + Math.sin(angle) * distance };
  });
}

function paintSprayBurst(
  context: CanvasRenderingContext2D,
  mark: SprayMark,
  point: DrawingPoint,
  index: number,
): void {
  const dotSize = Math.max(2, mark.size / 8);
  const offset = dotSize / 2;

  context.fillStyle = mark.color;

  for (const dot of sprayDotsAt(point, mark.seed, index, mark.size * SPRAY_RADIUS_RATIO)) {
    context.fillRect(dot.x - offset, dot.y - offset, dotSize, dotSize);
  }
}

function paintFill(context: CanvasRenderingContext2D, mark: FillMark): void {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  const paintedCount = floodFill(image, mark.point.x, mark.point.y, parseHexColor(mark.color), FILL_TOLERANCE);

  if (paintedCount > 0) {
    context.putImageData(image, 0, 0);
  }
}
