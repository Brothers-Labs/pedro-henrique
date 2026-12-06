import { computed, Injectable, signal } from '@angular/core';

import {
  addCustomBlock,
  canAddCustomBlock,
  EMPTY_LIBRARY,
  parseCustomBlockLibrary,
  removeCustomBlock,
  serializeCustomBlocks,
  suggestedBlockName,
  updateCustomBlock,
} from '../block-editor/custom-block-library';
import type { BlockDesign, CustomBlock, CustomBlockKind, CustomBlockLibrary } from '../models/custom-block.model';

export const CUSTOM_BLOCKS_STORAGE_KEY = 'pedro-henrique:pedro-craft:custom-blocks:v1';

/** Resultado de guardar: a tela tem uma frase para cada caso. */
export type SaveCustomBlockResult =
  | { readonly type: 'saved'; readonly block: CustomBlock }
  | { readonly type: 'full' }
  | { readonly type: 'storage-error' };

/**
 * Os blocos pintados em "Criar bloco", guardados no aparelho.
 *
 * Moram no `localStorage`, como as configurações: são pequenos (dois quadros
 * de 16 × 16 por bloco) e precisam estar prontos na hora em que um mundo
 * abre. A lista na tela só muda depois que o aparelho guardou de verdade —
 * a criança nunca vê um bloco que some ao recarregar.
 */
@Injectable({ providedIn: 'root' })
export class CustomBlocksService {
  private readonly library = signal<CustomBlockLibrary>(readLibrary());

  readonly blocks = computed(() => this.library().blocks);
  readonly canCreate = computed(() => canAddCustomBlock(this.library()));
  readonly suggestedName = computed(() => suggestedBlockName(this.library()));

  find(id: string): CustomBlock | null {
    return this.blocks().find((block) => block.id === id) ?? null;
  }

  create(name: string, design: BlockDesign, kind: CustomBlockKind): SaveCustomBlockResult {
    const added = addCustomBlock(this.library(), name, design, kind);

    if (!added) {
      return { type: 'full' };
    }

    return this.persist(added.library) ? { type: 'saved', block: added.block } : { type: 'storage-error' };
  }

  update(id: string, name: string, design: BlockDesign, kind: CustomBlockKind): SaveCustomBlockResult {
    const library = updateCustomBlock(this.library(), id, name, design, kind);
    const block = library.blocks.find((candidate) => candidate.id === id);

    // Apagado enquanto era pintado: guardar como bloco novo não perde o desenho.
    if (!block) {
      return this.create(name, design, kind);
    }

    return this.persist(library) ? { type: 'saved', block } : { type: 'storage-error' };
  }

  remove(id: string): boolean {
    return this.persist(removeCustomBlock(this.library(), id));
  }

  private persist(library: CustomBlockLibrary): boolean {
    try {
      localStorage.setItem(CUSTOM_BLOCKS_STORAGE_KEY, serializeCustomBlocks(library));
    } catch (error) {
      console.warn('PedroCraft: não foi possível guardar os blocos pintados.', error);
      return false;
    }

    this.library.set(library);

    return true;
  }
}

function readLibrary(): CustomBlockLibrary {
  try {
    const raw = localStorage.getItem(CUSTOM_BLOCKS_STORAGE_KEY);

    return raw ? parseCustomBlockLibrary(JSON.parse(raw) as unknown) : EMPTY_LIBRARY;
  } catch (error) {
    // Sem os blocos, o jogo abre do mesmo jeito; o aviso ajuda a entender um bloco que sumiu.
    console.warn('PedroCraft: os blocos pintados guardados não puderam ser lidos.', error);
    return EMPTY_LIBRARY;
  }
}
