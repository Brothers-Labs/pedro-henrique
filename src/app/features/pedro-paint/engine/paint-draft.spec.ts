import type { PaintMark } from '../models/paint.model';
import {
  isPaintMark,
  PAINT_DRAFT_STORAGE_KEY,
  parsePaintMarks,
  readPaintDraft,
  writePaintDraft,
} from './paint-draft';

const VALID_MARKS: readonly PaintMark[] = [
  { kind: 'traco', tool: 'arco-iris', color: '#ff4f9a', size: 14, points: [{ x: 1, y: 2 }] },
  { kind: 'spray', color: '#2ba8e0', size: 28, seed: 42, points: [{ x: 3, y: 4 }] },
  {
    kind: 'forma',
    shape: 'circulo',
    color: '#12b886',
    size: 6,
    isFilled: true,
    from: { x: 0, y: 0 },
    to: { x: 10, y: 10 },
  },
  { kind: 'balde', color: '#ffb703', point: { x: 5, y: 5 } },
  { kind: 'carimbo', emoji: '🦖', size: 49, point: { x: 7, y: 8 } },
];

/** Storage em memória que pode ser configurado para recusar tudo. */
function createStorage(isBroken = false): Storage {
  const items = new Map<string, string>();
  const refuse = (): never => {
    throw new DOMException('Sem espaço', 'QuotaExceededError');
  };

  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => (isBroken ? refuse() : (items.get(key) ?? null)),
    setItem: (key, value) => (isBroken ? refuse() : items.set(key, value)),
    removeItem: (key) => (isBroken ? refuse() : items.delete(key)),
  } as Storage;
}

describe('rascunho do Pedro Paint', () => {
  it('aceita todas as marcas válidas', () => {
    expect(parsePaintMarks(VALID_MARKS)).toEqual(VALID_MARKS);
  });

  it('descarta só as marcas inválidas e mantém o resto do quadro', () => {
    const value: unknown = [
      VALID_MARKS[0],
      { kind: 'traco', tool: 'martelo', color: '#ff0000', size: 5, points: [{ x: 0, y: 0 }] },
      { kind: 'balde', color: 'javascript:alert(1)', point: { x: 0, y: 0 } },
      { kind: 'spray', color: '#ff0000', size: 5, seed: 1.5, points: [{ x: 0, y: 0 }] },
      { kind: 'forma', shape: 'estrela', color: '#ff0000', size: 5, isFilled: false, from: { x: 0, y: 0 }, to: { x: 1, y: 1 } },
      { kind: 'carimbo', emoji: '', size: 10, point: { x: 0, y: 0 } },
      { kind: 'traco', tool: 'pincel', color: '#ff0000', size: -1, points: [{ x: 0, y: 0 }] },
      { kind: 'traco', tool: 'pincel', color: '#ff0000', size: 5, points: [] },
      { kind: 'balde', color: '#ff0000', point: { x: Number.NaN, y: 0 } },
      { kind: 'desconhecido' },
      null,
      'texto',
      [],
      VALID_MARKS[3],
    ];

    expect(parsePaintMarks(value)).toEqual([VALID_MARKS[0], VALID_MARKS[3]]);
  });

  it('não confia em nada que não seja uma lista', () => {
    expect(parsePaintMarks({ kind: 'balde' })).toEqual([]);
    expect(parsePaintMarks(null)).toEqual([]);
    expect(isPaintMark(undefined)).toBeFalse();
  });

  it('grava e lê de volta o mesmo quadro', () => {
    const storage = createStorage();

    expect(writePaintDraft(storage, VALID_MARKS)).toBeTrue();
    expect(readPaintDraft(storage)).toEqual(VALID_MARKS);
  });

  it('folha vazia apaga o rascunho em vez de guardar uma lista vazia', () => {
    const storage = createStorage();
    writePaintDraft(storage, VALID_MARKS);

    writePaintDraft(storage, []);

    expect(storage.getItem(PAINT_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it('JSON cortado vira folha em branco', () => {
    const storage = createStorage();
    storage.setItem(PAINT_DRAFT_STORAGE_KEY, '[{"kind":"balde"');

    expect(readPaintDraft(storage)).toEqual([]);
  });

  it('storage bloqueado não derruba a tela', () => {
    const storage = createStorage(true);

    expect(readPaintDraft(storage)).toEqual([]);
    expect(writePaintDraft(storage, VALID_MARKS)).toBeFalse();
  });
});
