import type { DrawingPoint } from '../../../core/models/drawing.model';
import type { PaintMark } from '../models/paint.model';

/**
 * Rascunho do Pedro Paint no `localStorage`.
 *
 * O que volta do storage é tratado como entrada externa: pode ser de uma
 * versão antiga, ter sido editado à mão ou estar cortado. Toda marca é
 * conferida campo a campo e a que não passa é descartada — o resto do quadro
 * continua valendo.
 */

export const PAINT_DRAFT_STORAGE_KEY = 'pedro-henrique:pedro-paint-draft:v1';

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const STROKE_TOOLS: ReadonlySet<string> = new Set(['lapis', 'pincel', 'arco-iris', 'borracha']);
const SHAPES: ReadonlySet<string> = new Set(['linha', 'retangulo', 'circulo']);
const MAX_EMOJI_LENGTH = 16;

export function readPaintDraft(storage: Storage): readonly PaintMark[] {
  try {
    const raw = storage.getItem(PAINT_DRAFT_STORAGE_KEY);

    return raw ? parsePaintMarks(JSON.parse(raw)) : [];
  } catch {
    // JSON cortado ou storage bloqueado: o quadro começa em branco.
    return [];
  }
}

/** Grava o rascunho. Devolve `false` quando o aparelho recusa (sem espaço, modo privado). */
export function writePaintDraft(storage: Storage, marks: readonly PaintMark[]): boolean {
  try {
    if (marks.length === 0) {
      storage.removeItem(PAINT_DRAFT_STORAGE_KEY);
    } else {
      storage.setItem(PAINT_DRAFT_STORAGE_KEY, JSON.stringify(marks));
    }

    return true;
  } catch {
    return false;
  }
}

/** Fica só com as marcas válidas. */
export function parsePaintMarks(value: unknown): readonly PaintMark[] {
  return Array.isArray(value) ? value.filter(isPaintMark) : [];
}

export function isPaintMark(value: unknown): value is PaintMark {
  if (!isRecord(value)) {
    return false;
  }

  switch (value['kind']) {
    case 'traco':
      return (
        typeof value['tool'] === 'string' &&
        STROKE_TOOLS.has(value['tool']) &&
        isColor(value['color']) &&
        isPositiveNumber(value['size']) &&
        isPointList(value['points'])
      );
    case 'spray':
      return (
        isColor(value['color']) &&
        isPositiveNumber(value['size']) &&
        Number.isInteger(value['seed']) &&
        isPointList(value['points'])
      );
    case 'forma':
      return (
        typeof value['shape'] === 'string' &&
        SHAPES.has(value['shape']) &&
        isColor(value['color']) &&
        isPositiveNumber(value['size']) &&
        typeof value['isFilled'] === 'boolean' &&
        isPoint(value['from']) &&
        isPoint(value['to'])
      );
    case 'balde':
      return isColor(value['color']) && isPoint(value['point']);
    case 'carimbo':
      return (
        typeof value['emoji'] === 'string' &&
        value['emoji'].length > 0 &&
        value['emoji'].length <= MAX_EMOJI_LENGTH &&
        isPositiveNumber(value['size']) &&
        isPoint(value['point'])
      );
    default:
      return false;
  }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value);
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isPoint(value: unknown): value is DrawingPoint {
  return (
    isRecord(value) &&
    typeof value['x'] === 'number' &&
    Number.isFinite(value['x']) &&
    typeof value['y'] === 'number' &&
    Number.isFinite(value['y'])
  );
}

function isPointList(value: unknown): value is readonly DrawingPoint[] {
  return Array.isArray(value) && value.length > 0 && value.every(isPoint);
}
