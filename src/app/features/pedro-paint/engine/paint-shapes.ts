import type { DrawingPoint } from '../../../core/models/drawing.model';
import type { ShapeMark, ShapeTool } from '../models/paint.model';

/**
 * Geometria das formas do Pedro Paint.
 *
 * Toda forma nasce do arrasto: do ponto onde o dedo encostou (`from`) até
 * onde ele está (`to`). As figuras fechadas cabem na caixa entre os dois
 * pontos, então a criança vê a forma crescer junto com o dedo.
 */

/** Caixa entre o ponto inicial e o final do arrasto. */
export interface ShapeBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Quanto a ponta de dentro da estrela fica do centro, em relação à de fora. */
const STAR_INNER_RATIO = 0.45;

const STAR_POINTS = 5;

export function shapeBox(from: DrawingPoint, to: DrawingPoint): ShapeBox {
  return {
    left: Math.min(from.x, to.x),
    top: Math.min(from.y, to.y),
    width: Math.abs(to.x - from.x),
    height: Math.abs(to.y - from.y),
  };
}

/**
 * Cantos das formas feitas só de retas, em ordem; `null` nas formas com
 * curva (círculo, oval e coração), que o canvas desenha com arcos.
 */
export function shapeCorners(mark: Pick<ShapeMark, 'shape' | 'from' | 'to'>): readonly DrawingPoint[] | null {
  const { from, to } = mark;
  const box = shapeBox(from, to);
  const { left, top, width, height } = box;

  switch (mark.shape) {
    case 'linha':
      return [from, to];
    case 'retangulo':
      return [
        { x: left, y: top },
        { x: left + width, y: top },
        { x: left + width, y: top + height },
        { x: left, y: top + height },
      ];
    case 'triangulo':
      return [
        { x: left + width / 2, y: top },
        { x: left + width, y: top + height },
        { x: left, y: top + height },
      ];
    case 'triangulo-retangulo':
      // O canto reto fica na coluna de onde o dedo começou e na linha de onde ele parou.
      return [from, { x: from.x, y: to.y }, to];
    case 'estrela':
      return starCorners(box);
    case 'pentagono':
      // Ponta para cima, como a casinha que a criança desenha.
      return polygonCorners(box, 5, -Math.PI / 2);
    case 'hexagono':
      // Lados retos em cima e embaixo, como o favo de mel.
      return polygonCorners(box, 6, 0);
    case 'circulo':
    case 'oval':
    case 'coracao':
      return null;
  }
}

/** Traça o caminho da forma no canvas; quem chama decide entre contorno e cheio. */
export function traceShape(context: CanvasRenderingContext2D, mark: ShapeMark): void {
  const corners = shapeCorners(mark);

  context.beginPath();

  if (corners) {
    // A linha é a única forma aberta: as outras têm miolo para pintar.
    traceCorners(context, corners, mark.shape !== 'linha');
    return;
  }

  traceCurvedShape(context, mark.shape, shapeBox(mark.from, mark.to));
}

function traceCorners(context: CanvasRenderingContext2D, corners: readonly DrawingPoint[], isClosed: boolean): void {
  corners.forEach((corner, index) => {
    if (index === 0) {
      context.moveTo(corner.x, corner.y);
      return;
    }

    context.lineTo(corner.x, corner.y);
  });

  if (isClosed) {
    context.closePath();
  }
}

function traceCurvedShape(context: CanvasRenderingContext2D, shape: ShapeTool, box: ShapeBox): void {
  const { left, top, width, height } = box;
  const centerX = left + width / 2;
  const centerY = top + height / 2;

  if (shape === 'circulo') {
    // Sempre redondo: o lado menor da caixa é o tamanho do círculo.
    context.arc(centerX, centerY, Math.min(width, height) / 2, 0, Math.PI * 2);
    return;
  }

  if (shape === 'oval') {
    context.ellipse(centerX, centerY, width / 2, height / 2, 0, 0, Math.PI * 2);
    return;
  }

  traceHeart(context, box);
}

/** Duas curvas que se encontram no vão de cima e descem até a ponta de baixo. */
function traceHeart(context: CanvasRenderingContext2D, box: ShapeBox): void {
  const { left, top, width, height } = box;
  const centerX = left + width / 2;
  const notchY = top + height * 0.3;
  const bottomY = top + height;

  context.moveTo(centerX, bottomY);
  context.bezierCurveTo(left - width * 0.05, top + height * 0.6, left, top - height * 0.1, centerX, notchY);
  context.bezierCurveTo(left + width, top - height * 0.1, left + width * 1.05, top + height * 0.6, centerX, bottomY);
  context.closePath();
}

/** Cantos de um polígono regular esticado para caber na caixa. */
function polygonCorners(box: ShapeBox, sides: number, startAngle: number): readonly DrawingPoint[] {
  return Array.from({ length: sides }, (_, index) => pointOnBox(box, startAngle + (index * Math.PI * 2) / sides, 1));
}

/** Cinco pontas de fora intercaladas com cinco cantos de dentro, a primeira ponta para cima. */
function starCorners(box: ShapeBox): readonly DrawingPoint[] {
  return Array.from({ length: STAR_POINTS * 2 }, (_, index) =>
    pointOnBox(box, -Math.PI / 2 + (index * Math.PI) / STAR_POINTS, index % 2 === 0 ? 1 : STAR_INNER_RATIO),
  );
}

function pointOnBox(box: ShapeBox, angle: number, radiusRatio: number): DrawingPoint {
  const radiusX = (box.width / 2) * radiusRatio;
  const radiusY = (box.height / 2) * radiusRatio;

  return {
    x: box.left + box.width / 2 + Math.cos(angle) * radiusX,
    y: box.top + box.height / 2 + Math.sin(angle) * radiusY,
  };
}
