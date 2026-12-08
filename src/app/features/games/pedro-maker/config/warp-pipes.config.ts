/** Para onde a boca do cano aponta: para cima é o cano de pé, como sempre foi. */
export type WarpPipeOrientation = 'up' | 'down' | 'right' | 'left';

/** As cores do tubo: o brilho na lateral, a borda escura da boca e o fundo da entrada. */
export interface WarpPipePalette {
  readonly body: string;
  readonly shine: string;
  readonly rim: string;
  readonly hole: string;
}

export interface WarpPipeLook {
  /** Como o editor chama o cano depois da palavra "Cano": "Cano vermelho". */
  readonly label: string;
  readonly palette: WarpPipePalette;
  readonly orientation: WarpPipeOrientation;
  /** O cano transparente é de vidro: dá para ver através dele. */
  readonly isGlass: boolean;
}

const GREEN: WarpPipePalette = { body: '#2fae4e', shine: '#7ee08f', rim: '#1f7a34', hole: '#123d1c' };
const RED: WarpPipePalette = { body: '#e0413a', shine: '#ff9b8f', rim: '#9c2620', hole: '#4a120f' };
const BLUE: WarpPipePalette = { body: '#3b78e7', shine: '#9cc2ff', rim: '#244f9e', hole: '#0f2347' };
const YELLOW: WarpPipePalette = { body: '#f2c218', shine: '#fff09a', rim: '#b08605', hole: '#4a3804' };
const GLASS: WarpPipePalette = { body: '#bfe9ff', shine: '#ffffff', rim: '#7fbfdf', hole: '#5a9fc4' };

/**
 * Cada letra do cano mágico tem a sua cara, como o Pedro pediu: a letra diz
 * a que cano ele leva e também como ele é. Por isso a cara sai da letra, sem
 * outra escolha no editor: o par C é sempre o cano vermelho.
 */
export const WARP_PIPE_LOOKS = {
  A: { label: 'normal', palette: GREEN, orientation: 'up', isGlass: false },
  B: { label: 'de cabeça pra baixo', palette: GREEN, orientation: 'down', isGlass: false },
  C: { label: 'vermelho', palette: RED, orientation: 'up', isGlass: false },
  D: { label: 'azul', palette: BLUE, orientation: 'up', isGlass: false },
  E: { label: 'amarelo', palette: YELLOW, orientation: 'up', isGlass: false },
  F: { label: 'transparente', palette: GLASS, orientation: 'up', isGlass: true },
  G: { label: 'virado para a direita', palette: GREEN, orientation: 'right', isGlass: false },
  H: { label: 'virado para a esquerda', palette: GREEN, orientation: 'left', isGlass: false },
} as const satisfies Readonly<Record<string, WarpPipeLook>>;

export type WarpPipePair = keyof typeof WARP_PIPE_LOOKS;

export const WARP_PIPE_PAIRS = Object.keys(WARP_PIPE_LOOKS) as readonly WarpPipePair[];

/**
 * A cara do cano de uma letra. Pares com nome, das fases antigas do Pedro,
 * continuam com o cano verde de pé.
 */
export function warpPipeLook(pair: string | null | undefined): WarpPipeLook {
  return isWarpPipePair(pair) ? WARP_PIPE_LOOKS[pair] : WARP_PIPE_LOOKS.A;
}

function isWarpPipePair(pair: string | null | undefined): pair is WarpPipePair {
  return pair !== null && pair !== undefined && Object.hasOwn(WARP_PIPE_LOOKS, pair);
}
