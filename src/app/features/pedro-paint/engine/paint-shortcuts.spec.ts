import { SHAPE_TOOLS } from '../data/paint.data';
import { cycleShape, isShapeTool, paintShortcutFor, type ShortcutKeys } from './paint-shortcuts';

function keys(key: string, modifiers: Partial<Omit<ShortcutKeys, 'key'>> = {}): ShortcutKeys {
  return { key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...modifiers };
}

describe('atalhos do Pedro Paint', () => {
  it('reconhece cada atalho, com Ctrl ou com a tecla Command do Mac', () => {
    expect(paintShortcutFor(keys('z', { ctrlKey: true }))).toBe('undo');
    expect(paintShortcutFor(keys('Z', { ctrlKey: true, shiftKey: true }))).toBe('redo');
    expect(paintShortcutFor(keys('y', { metaKey: true }))).toBe('redo');
    expect(paintShortcutFor(keys('c', { ctrlKey: true }))).toBe('copy-image');
    expect(paintShortcutFor(keys('n', { ctrlKey: true }))).toBe('new-paper');
    expect(paintShortcutFor(keys('k', { ctrlKey: true }))).toBe('next-shape');
    expect(paintShortcutFor(keys('K', { ctrlKey: true, shiftKey: true }))).toBe('previous-shape');
    expect(paintShortcutFor(keys('F4', { altKey: true }))).toBe('discard-paper');
  });

  it('ignora teclas soltas e combinações que não são do Paint', () => {
    expect(paintShortcutFor(keys('z'))).toBeNull();
    expect(paintShortcutFor(keys('F4'))).toBeNull();
    expect(paintShortcutFor(keys('v', { ctrlKey: true }))).withContext('colar chega pelo evento paste').toBeNull();
    expect(paintShortcutFor(keys('c', { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(paintShortcutFor(keys('n', { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(paintShortcutFor(keys('z', { ctrlKey: true, altKey: true }))).toBeNull();
  });

  it('Ctrl+K anda para a forma da direita e dá a volta no fim', () => {
    expect(cycleShape('linha', 1)).toBe('retangulo');
    expect(cycleShape('hexagono', 1)).toBe('linha');
    expect(cycleShape('retangulo', -1)).toBe('linha');
    expect(cycleShape('linha', -1)).toBe('hexagono');
  });

  it('sem forma na mão, começa pela primeira ou pela última', () => {
    expect(cycleShape('pincel', 1)).toBe(SHAPE_TOOLS[0]);
    expect(cycleShape('balde', -1)).toBe(SHAPE_TOOLS[SHAPE_TOOLS.length - 1]);
  });

  it('sabe o que é forma', () => {
    expect(SHAPE_TOOLS.every(isShapeTool)).toBeTrue();
    expect(isShapeTool('conta-gotas')).toBeFalse();
    expect(isShapeTool('carimbo')).toBeFalse();
  });
});
