import type { BrushSize } from '../../../core/models/drawing.model';
import type { PaintTool, PaintToolOption } from '../models/paint.model';

/**
 * Conteúdo do Pedro Paint.
 *
 * A paleta e os carimbos vêm da prancheta (`core/data/drawing.data.ts`): as
 * duas telas pintam com as mesmas cores e guardam na mesma pasta.
 */

/** Tamanho interno da folha, em pixels. Deitada, como a tela de um computador. */
export const PAINT_WIDTH = 1280;
export const PAINT_HEIGHT = 800;

export const PAINT_TOOLS: readonly PaintToolOption[] = [
  { id: 'pincel', label: 'Pincel', emoji: '🖌️', hint: 'Pincel: arraste para pintar.' },
  { id: 'lapis', label: 'Lápis', emoji: '✏️', hint: 'Lápis: traço fino e firme.' },
  { id: 'arco-iris', label: 'Arco-íris', emoji: '🌈', hint: 'Arco-íris: a cor muda enquanto você pinta.' },
  { id: 'spray', label: 'Spray', emoji: '💨', hint: 'Spray: arraste para soltar a tinta.' },
  { id: 'balde', label: 'Balde', emoji: '🪣', hint: 'Balde: toque numa área para pintar tudo.' },
  { id: 'borracha', label: 'Borracha', emoji: '🧽', hint: 'Borracha: arraste para apagar.' },
  { id: 'linha', label: 'Linha', emoji: '📏', hint: 'Linha: arraste de um ponto ao outro.' },
  { id: 'retangulo', label: 'Quadrado', emoji: '⬛', hint: 'Quadrado: arraste para desenhar.' },
  { id: 'circulo', label: 'Círculo', emoji: '⚪', hint: 'Círculo: arraste para desenhar.' },
  { id: 'carimbo', label: 'Carimbo', emoji: '⭐', hint: 'Carimbo: toque para carimbar.' },
];

/** Ferramentas em que faz sentido escolher entre contorno e figura cheia. */
export const FILLABLE_TOOLS: ReadonlySet<PaintTool> = new Set<PaintTool>(['retangulo', 'circulo']);

/** Espessuras, medidas na folha interna. */
export const PAINT_SIZES: readonly BrushSize[] = [
  { value: 6, label: 'Fino' },
  { value: 14, label: 'Médio' },
  { value: 28, label: 'Grosso' },
  { value: 48, label: 'Bem grosso' },
];

/** O lápis fica sempre fino, qualquer que seja a espessura escolhida. */
export const PENCIL_SIZE_RATIO = 0.4;

/** A borracha é sempre mais larga que o pincel: apagar precisa ser fácil. */
export const PAINT_ERASER_RATIO = 2;

/** Raio do spray em relação à espessura escolhida. */
export const SPRAY_RADIUS_RATIO = 1.6;

/** Pontinhos soltos a cada ponto do traço do spray. */
export const SPRAY_DOTS_PER_POINT = 18;

/** Tamanho do carimbo em relação à espessura escolhida. */
export const PAINT_STAMP_RATIO = 5;

/** Passo de cor do pincel arco-íris, em graus de matiz por ponto do traço. */
export const RAINBOW_HUE_STEP = 9;

/**
 * Quanto uma cor pode diferir da tocada e ainda ser pintada pelo balde.
 *
 * Sem folga, o balde deixaria um contorno branco em volta de todo traço: as
 * bordas são suavizadas e têm tons intermediários.
 */
export const FILL_TOLERANCE = 48;

/** Passos de histórico guardados. Acima disso, o mais antigo sai. */
export const MAX_PAINT_HISTORY = 50;

/** Títulos sorteados quando a criança guarda sem escrever um nome. */
export const PAINT_FALLBACK_TITLES: readonly string[] = [
  'Meu quadro',
  'Pintura do Pedro',
  'Obra-prima',
  'Quadro colorido',
];
