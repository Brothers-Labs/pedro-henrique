import type { DrawingPoint } from '../../../core/models/drawing.model';
import { MAX_IMAGE_SOURCE_LENGTH, MAX_PAPERS, SHAPE_TOOLS } from '../data/paint.data';
import type { PaintMark } from '../models/paint.model';

/**
 * Rascunho do Pedro Paint no `localStorage`.
 *
 * O que volta do storage é tratado como entrada externa: pode ser de uma
 * versão antiga, ter sido editado à mão ou estar cortado. Toda marca é
 * conferida campo a campo e a que não passa é descartada — o resto do quadro
 * continua valendo.
 *
 * Desde que o quadro ganhou vários papéis, o rascunho guarda todos eles e
 * qual estava na mesa. O rascunho antigo, uma lista de marcas só, volta como
 * um papel.
 */

export const PAINT_DRAFT_STORAGE_KEY = 'pedro-henrique:pedro-paint-draft:v1';

const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const STROKE_TOOLS: ReadonlySet<string> = new Set(['lapis', 'pincel', 'arco-iris', 'borracha']);
const SHAPES: ReadonlySet<string> = new Set(SHAPE_TOOLS);
const MAX_EMOJI_LENGTH = 16;
const IMAGE_SOURCE_PREFIX = 'data:image/';
const DRAFT_VERSION = 2;

/** Os papéis do rascunho, cada um com as marcas que estavam nele, e o papel que estava na mesa. */
export interface PaintDraft {
  readonly papers: readonly (readonly PaintMark[])[];
  readonly index: number;
}

const EMPTY_DRAFT: PaintDraft = { papers: [[]], index: 0 };

export function readPaintDraft(storage: Storage): PaintDraft {
  try {
    const raw = storage.getItem(PAINT_DRAFT_STORAGE_KEY);

    return raw ? parsePaintDraft(JSON.parse(raw)) : EMPTY_DRAFT;
  } catch {
    // JSON cortado ou storage bloqueado: o quadro começa em branco.
    return EMPTY_DRAFT;
  }
}

/** Grava o rascunho. Devolve `false` quando o aparelho recusa (sem espaço, modo privado). */
export function writePaintDraft(storage: Storage, draft: PaintDraft): boolean {
  try {
    if (draft.papers.every((marks) => marks.length === 0)) {
      storage.removeItem(PAINT_DRAFT_STORAGE_KEY);
    } else {
      storage.setItem(PAINT_DRAFT_STORAGE_KEY, JSON.stringify({ version: DRAFT_VERSION, ...draft }));
    }

    return true;
  } catch {
    return false;
  }
}

/** Aceita o rascunho de vários papéis e o antigo, de um papel só. */
export function parsePaintDraft(value: unknown): PaintDraft {
  if (Array.isArray(value)) {
    return { papers: [parsePaintMarks(value)], index: 0 };
  }

  if (!isRecord(value) || !Array.isArray(value['papers'])) {
    return EMPTY_DRAFT;
  }

  const papers = value['papers'].slice(0, MAX_PAPERS).map(parsePaintMarks);
  const index = value['index'];

  if (papers.length === 0) {
    return EMPTY_DRAFT;
  }

  return {
    papers,
    index: Number.isInteger(index) && Number(index) >= 0 && Number(index) < papers.length ? Number(index) : 0,
  };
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
    case 'imagem':
      return (
        typeof value['src'] === 'string' &&
        value['src'].startsWith(IMAGE_SOURCE_PREFIX) &&
        value['src'].length <= MAX_IMAGE_SOURCE_LENGTH &&
        isFiniteNumber(value['x']) &&
        isFiniteNumber(value['y']) &&
        isPositiveNumber(value['width']) &&
        isPositiveNumber(value['height'])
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

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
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
