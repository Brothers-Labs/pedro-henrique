/**
 * Blocos que a criança pinta em "Criar bloco".
 *
 * Ficam guardados no aparelho e entram no conteúdo do jogo como blocos de
 * verdade: vão para a mochila do Criativo, são colocados no mundo e salvos
 * com ele pelo id de texto, como qualquer bloco do JSON.
 */

/** Todo bloco pintado tem id `custom-<número>`: nenhum bloco do JSON pode começar assim. */
export const CUSTOM_BLOCK_ID_PREFIX = 'custom-';

/** Quantos blocos pintados cabem: o bastante para brincar, pouco para a lista não confundir. */
export const MAX_CUSTOM_BLOCKS = 12;

/** Nome curto o bastante para caber no cartão e na dica da mochila. */
export const CUSTOM_BLOCK_NAME_MAX_LENGTH = 24;

/** 16 × 16 cores `#rrggbb`, linha por linha, de cima para baixo. */
export type PixelGrid = readonly string[];

/**
 * O desenho do bloco: o topo e os lados. A face de baixo repete os lados —
 * quase nunca aparece, e uma terceira face seria mais uma escolha para a
 * criança sem quase nada a ganhar.
 */
export interface BlockDesign {
  readonly top: PixelGrid;
  readonly side: PixelGrid;
}

/**
 * O que o bloco pintado é: `block` é o bloco para construir; `piston` é o
 * pistão com o desenho da criança, que estica o braço quando a alavanca liga
 * e puxa o bloco de slime quando desliga.
 */
export const CUSTOM_BLOCK_KINDS = ['block', 'piston'] as const;

export type CustomBlockKind = (typeof CUSTOM_BLOCK_KINDS)[number];

export interface CustomBlock {
  readonly id: string;
  readonly name: string;
  readonly kind: CustomBlockKind;
  readonly design: BlockDesign;
}

/** O que está guardado no aparelho. `nextNumber` nunca volta atrás, nem quando um bloco é apagado. */
export interface CustomBlockLibrary {
  readonly nextNumber: number;
  readonly blocks: readonly CustomBlock[];
}

/** A parte do bloco que o "Escolher opção" manda pintar. */
export type FaceOption = 'all' | 'top' | 'sides';

export function isCustomBlockId(id: string): boolean {
  return id.startsWith(CUSTOM_BLOCK_ID_PREFIX);
}

export function customBlockId(number: number): string {
  return `${CUSTOM_BLOCK_ID_PREFIX}${number}`;
}

export function isCustomBlockKind(value: unknown): value is CustomBlockKind {
  return (CUSTOM_BLOCK_KINDS as readonly unknown[]).includes(value);
}

/** O pistão pintado esticado: o mesmo desenho, no outro jeito do circuito. */
export function extendedPistonId(id: string): string {
  return `${id}-extended`;
}
