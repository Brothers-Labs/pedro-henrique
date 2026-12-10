import { findEditorPiece } from '../config/object-catalog';
import type { LevelObject, LevelObjectProperties, LevelObjectType } from '../models/level.model';
import { placeObject, type EditorLevel, type GridCell } from './editor-state';

/**
 * As duas gavetas da área de cópia do editor: Ctrl+C e Ctrl+V guardam e
 * colam recursos (blocos, itens, canos...), e Ctrl+Shift+C e Ctrl+Shift+V,
 * personagens (inimigos e amigos). Copiar numa gaveta não apaga a outra.
 */
export type ClipboardSlot = 'recurso' | 'personagem';

/** A peça guardada, sem posição nem id: cada colagem ganha os seus. */
export interface CopiedPiece {
  readonly type: LevelObjectType;
  readonly properties?: LevelObjectProperties;
}

export type EditorClipboard = Readonly<Record<ClipboardSlot, CopiedPiece | null>>;

export const EMPTY_CLIPBOARD: EditorClipboard = { recurso: null, personagem: null };

/** Amigos que falam ou cantam ficam fora da aba Inimigos, mas são personagens da fase. */
const FRIEND_TYPES: ReadonlySet<LevelObjectType> = new Set<LevelObjectType>(['talking-flower']);

/** Inimigos e amigos são personagens; todo o resto é recurso. */
export function clipboardSlotOf(object: Pick<LevelObject, 'type' | 'properties'>): ClipboardSlot {
  const isCharacter = FRIEND_TYPES.has(object.type) || findEditorPiece(object)?.category === 'inimigos';

  return isCharacter ? 'personagem' : 'recurso';
}

/** Guarda a peça na gaveta dela, com as propriedades, e deixa a outra gaveta como estava. */
export function copyToClipboard(clipboard: EditorClipboard, object: LevelObject): EditorClipboard {
  const copied: CopiedPiece = object.properties ? { type: object.type, properties: object.properties } : { type: object.type };

  return { ...clipboard, [clipboardSlotOf(object)]: copied };
}

/**
 * Cola a peça da gaveta na célula. Segue a regra de colocar do pincel: a
 * peça de lugar único (início e portal) sai de onde estava e vem para cá.
 * Sem nada na gaveta, a fase fica como está.
 */
export function pasteFromClipboard(level: EditorLevel, clipboard: EditorClipboard, slot: ClipboardSlot, cell: GridCell, id: string): EditorLevel {
  const copied = clipboard[slot];

  return copied ? placeObject(level, copied.type, cell.x, cell.y, id, copied.properties) : level;
}
