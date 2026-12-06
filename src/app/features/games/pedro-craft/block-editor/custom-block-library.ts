import {
  type BlockDesign,
  CUSTOM_BLOCK_NAME_MAX_LENGTH,
  type CustomBlock,
  customBlockId,
  type CustomBlockKind,
  type CustomBlockLibrary,
  isCustomBlockKind,
  MAX_CUSTOM_BLOCKS,
} from '../models/custom-block.model';
import { isPixelGrid } from './pixel-grid';

/**
 * Os blocos pintados guardados no aparelho, como funções puras.
 *
 * O que vem do aparelho é tratado como entrada desconhecida: alguém pode ter
 * mexido, ou o aparelho guardou pela metade. Um bloco estragado sai da lista
 * sozinho; os outros continuam.
 */

/**
 * Versão do formato guardado; um formato novo ganha outra chave no aparelho.
 * O "kind" (bloco ou pistão) entrou depois sem trocar a versão: é opcional, e
 * o bloco guardado antes dele continua sendo o bloco de construir.
 */
export const CUSTOM_BLOCKS_VERSION = 1;

export const EMPTY_LIBRARY: CustomBlockLibrary = { nextNumber: 1, blocks: [] };

const CUSTOM_ID = /^custom-([1-9]\d*)$/;

export function canAddCustomBlock(library: CustomBlockLibrary): boolean {
  return library.blocks.length < MAX_CUSTOM_BLOCKS;
}

/** Nome que aparece no campo vazio e que vale se a criança não escrever nada. */
export function suggestedBlockName(library: CustomBlockLibrary): string {
  return `Meu bloco ${library.nextNumber}`;
}

/** Nome digitado: sem espaços sobrando e com tamanho de cartão; vazio vira o sugerido. */
export function normalizeBlockName(name: string, fallback: string): string {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, CUSTOM_BLOCK_NAME_MAX_LENGTH).trim();

  return clean === '' ? fallback : clean;
}

/** Guarda um bloco novo; `null` quando já não cabe nenhum. */
export function addCustomBlock(
  library: CustomBlockLibrary,
  name: string,
  design: BlockDesign,
  kind: CustomBlockKind,
): { readonly library: CustomBlockLibrary; readonly block: CustomBlock } | null {
  if (!canAddCustomBlock(library)) {
    return null;
  }

  const block: CustomBlock = {
    id: customBlockId(library.nextNumber),
    name: normalizeBlockName(name, suggestedBlockName(library)),
    kind,
    design,
  };

  return { library: { nextNumber: library.nextNumber + 1, blocks: [...library.blocks, block] }, block };
}

/**
 * Troca o desenho, o nome e o que o bloco é. O id continua o mesmo: os
 * mundos onde ele foi colocado passam a mostrar o desenho novo.
 */
export function updateCustomBlock(
  library: CustomBlockLibrary,
  id: string,
  name: string,
  design: BlockDesign,
  kind: CustomBlockKind,
): CustomBlockLibrary {
  return {
    ...library,
    blocks: library.blocks.map((block) => (block.id === id ? { id, name: normalizeBlockName(name, block.name), kind, design } : block)),
  };
}

/** O número não volta para a fila: um mundo antigo nunca confunde o bloco apagado com um novo. */
export function removeCustomBlock(library: CustomBlockLibrary, id: string): CustomBlockLibrary {
  return { ...library, blocks: library.blocks.filter((block) => block.id !== id) };
}

export function serializeCustomBlocks(library: CustomBlockLibrary): string {
  return JSON.stringify({ version: CUSTOM_BLOCKS_VERSION, ...library });
}

/** Lê o que veio do aparelho. Nada aproveitável vira a lista vazia. */
export function parseCustomBlockLibrary(value: unknown): CustomBlockLibrary {
  if (!isRecord(value) || value['version'] !== CUSTOM_BLOCKS_VERSION || !Array.isArray(value['blocks'])) {
    return EMPTY_LIBRARY;
  }

  const blocks = uniqueById(value['blocks'].map(parseCustomBlock).filter((block) => block !== null)).slice(0, MAX_CUSTOM_BLOCKS);
  const highestNumber = Math.max(0, ...blocks.map((block) => numberOf(block.id)));
  const storedNext = value['nextNumber'];
  const nextNumber = typeof storedNext === 'number' && Number.isSafeInteger(storedNext) && storedNext > 0 ? storedNext : 1;

  // O número seguinte nunca fica para trás de um bloco que existe: o id do próximo bloco não pode repetir.
  return { nextNumber: Math.max(nextNumber, highestNumber + 1), blocks };
}

function parseCustomBlock(value: unknown): CustomBlock | null {
  if (!isRecord(value) || typeof value['id'] !== 'string' || !CUSTOM_ID.test(value['id']) || typeof value['name'] !== 'string') {
    return null;
  }

  const design = value['design'];

  if (!isRecord(design) || !isPixelGrid(design['top']) || !isPixelGrid(design['side'])) {
    return null;
  }

  const name = normalizeBlockName(value['name'], `Meu bloco ${numberOf(value['id'])}`);

  // Sem "kind" (guardado antes do pistão) ou com um que esta versão não conhece, o bloco é o de construir.
  const kind = isCustomBlockKind(value['kind']) ? value['kind'] : 'block';

  return { id: value['id'], name, kind, design: { top: design['top'], side: design['side'] } };
}

function uniqueById(blocks: readonly CustomBlock[]): readonly CustomBlock[] {
  const seen = new Set<string>();

  return blocks.filter((block) => !seen.has(block.id) && seen.add(block.id));
}

function numberOf(id: string): number {
  return Number(CUSTOM_ID.exec(id)?.[1] ?? 0);
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
