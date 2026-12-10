import type { LevelObject } from '../models/level.model';
import { clipboardSlotOf, copyToClipboard, EMPTY_CLIPBOARD, pasteFromClipboard } from './editor-clipboard';
import { createStarterLevel, objectAt } from './editor-state';

function piece(type: LevelObject['type'], properties?: LevelObject['properties']): LevelObject {
  return { id: `${type}-1`, type, x: 3, y: 4, ...(properties ? { properties } : {}) };
}

describe('Área de cópia do editor do Pedro Maker', () => {
  let sequence = 0;
  const nextId = (): string => `peca-${(sequence += 1)}`;

  it('separa personagens (inimigos e amigos) de recursos', () => {
    expect(clipboardSlotOf(piece('slime'))).toBe('personagem');
    expect(clipboardSlotOf(piece('singing-plant'))).toBe('personagem');
    expect(clipboardSlotOf(piece('talking-flower', { text: 'Oi!' }))).toBe('personagem');
    expect(clipboardSlotOf(piece('brick'))).toBe('recurso');
    expect(clipboardSlotOf(piece('flower-coin-large'))).toBe('recurso');
    expect(clipboardSlotOf(piece('warp-pipe', { pair: 'C' }))).toBe('recurso');
  });

  it('guarda o recurso e o personagem em gavetas separadas: copiar um não apaga o outro', () => {
    const withPipe = copyToClipboard(EMPTY_CLIPBOARD, piece('warp-pipe', { pair: 'C' }));
    const withBoth = copyToClipboard(withPipe, piece('slime'));

    expect(withBoth.recurso).toEqual({ type: 'warp-pipe', properties: { pair: 'C' } });
    expect(withBoth.personagem).toEqual({ type: 'slime' });
  });

  it('cola a peça com as propriedades dela na célula pedida', () => {
    const level = createStarterLevel('Teste', 'vale', nextId);
    const clipboard = copyToClipboard(EMPTY_CLIPBOARD, piece('warp-pipe', { pair: 'C' }));
    const pasted = pasteFromClipboard(level, clipboard, 'recurso', { x: 10, y: 5 }, 'colada');

    expect(objectAt(pasted, 10, 5)).toEqual({ id: 'colada', type: 'warp-pipe', x: 10, y: 5, properties: { pair: 'C' } });
  });

  it('colar com a gaveta vazia deixa a fase como está', () => {
    const level = createStarterLevel('Teste', 'vale', nextId);
    const clipboard = copyToClipboard(EMPTY_CLIPBOARD, piece('brick'));

    expect(pasteFromClipboard(level, clipboard, 'personagem', { x: 10, y: 5 }, 'colada')).toBe(level);
  });

  it('colar o início move o que já existe, como o pincel', () => {
    const level = createStarterLevel('Teste', 'vale', nextId);
    const clipboard = copyToClipboard(EMPTY_CLIPBOARD, piece('start'));
    const pasted = pasteFromClipboard(level, clipboard, 'recurso', { x: 12, y: 5 }, 'colada');
    const starts = pasted.objects.filter((object) => object.type === 'start');

    expect(starts.length).toBe(1);
    expect(starts[0]).toEqual(jasmine.objectContaining({ x: 12, y: 5 }));
  });
});
