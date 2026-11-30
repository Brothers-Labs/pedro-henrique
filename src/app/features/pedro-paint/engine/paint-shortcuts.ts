import { SHAPE_TOOLS } from '../data/paint.data';
import type { PaintTool, ShapeTool } from '../models/paint.model';

/**
 * Atalhos de teclado do Pedro Paint.
 *
 * Ctrl+V não está aqui: colar chega pelo evento `paste`, que já traz a
 * imagem sem pedir permissão ao navegador.
 */
export type PaintShortcut =
  | 'undo'
  | 'redo'
  | 'copy-image'
  | 'new-paper'
  | 'next-shape'
  | 'previous-shape'
  | 'discard-paper';

export type ShortcutKeys = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey'>;

export function paintShortcutFor(event: ShortcutKeys): PaintShortcut | null {
  if (event.altKey && event.key === 'F4') {
    return 'discard-paper';
  }

  if (!(event.ctrlKey || event.metaKey) || event.altKey) {
    return null;
  }

  switch (event.key.toLowerCase()) {
    case 'z':
      return event.shiftKey ? 'redo' : 'undo';
    case 'y':
      return 'redo';
    case 'c':
      return event.shiftKey ? null : 'copy-image';
    case 'n':
      return event.shiftKey ? null : 'new-paper';
    case 'k':
      return event.shiftKey ? 'previous-shape' : 'next-shape';
    default:
      return null;
  }
}

export function isShapeTool(tool: PaintTool): tool is ShapeTool {
  return (SHAPE_TOOLS as readonly PaintTool[]).includes(tool);
}

/**
 * A forma vizinha nos botões, dando a volta nas pontas. Sem forma na mão,
 * para a direita começa na primeira e para a esquerda, na última.
 */
export function cycleShape(tool: PaintTool, step: 1 | -1): ShapeTool {
  if (!isShapeTool(tool)) {
    return step === 1 ? SHAPE_TOOLS[0] : SHAPE_TOOLS[SHAPE_TOOLS.length - 1];
  }

  const index = SHAPE_TOOLS.indexOf(tool);

  return SHAPE_TOOLS[(index + step + SHAPE_TOOLS.length) % SHAPE_TOOLS.length];
}
