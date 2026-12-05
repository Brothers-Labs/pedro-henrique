import type { BrushSize } from '../../../core/models/drawing.model';
import type { PaintTool, PaintToolOption, ShapeTool } from '../models/paint.model';

/**
 * Conteúdo do Pedro Paint.
 *
 * A paleta e os carimbos ficam em `core/data/drawing.data.ts`, junto da pasta
 * de desenhos do aparelho, onde os quadros são guardados.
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
  { id: 'conta-gotas', label: 'Copiar cor', emoji: '💧', hint: 'Copiar cor: toque na folha para pegar a cor dali.' },
  { id: 'linha', label: 'Linha', emoji: '📏', hint: 'Linha: arraste de um ponto ao outro.' },
  { id: 'retangulo', label: 'Quadrado', emoji: '⬛', hint: 'Quadrado: arraste para desenhar.' },
  { id: 'circulo', label: 'Círculo', emoji: '⚪', hint: 'Círculo: arraste para desenhar. Ele sai sempre redondo.' },
  { id: 'oval', label: 'Oval', emoji: '🥚', hint: 'Oval: arraste para desenhar, comprido ou achatado.' },
  { id: 'triangulo', label: 'Triângulo', emoji: '🔺', hint: 'Triângulo: arraste para desenhar.' },
  {
    id: 'triangulo-retangulo',
    label: 'Triângulo retângulo',
    emoji: '📐',
    hint: 'Triângulo retângulo: o canto reto fica embaixo de onde você começou.',
  },
  { id: 'estrela', label: 'Estrela', emoji: '🌟', hint: 'Estrela: arraste para desenhar.' },
  { id: 'coracao', label: 'Coração', emoji: '❤️', hint: 'Coração: arraste para desenhar.' },
  { id: 'pentagono', label: 'Pentágono', emoji: '⬟', hint: 'Pentágono: cinco lados. Arraste para desenhar.' },
  { id: 'hexagono', label: 'Hexágono', emoji: '⬢', hint: 'Hexágono: seis lados. Arraste para desenhar.' },
  { id: 'carimbo', label: 'Carimbo', emoji: '⭐', hint: 'Carimbo: toque para carimbar.' },
];

/** As formas na ordem dos botões: Ctrl+K passa para a da direita, Ctrl+Shift+K para a da esquerda. */
export const SHAPE_TOOLS: readonly ShapeTool[] = [
  'linha',
  'retangulo',
  'circulo',
  'oval',
  'triangulo',
  'triangulo-retangulo',
  'estrela',
  'coracao',
  'pentagono',
  'hexagono',
];

/** Toda forma fechada pode sair só no contorno ou cheia; a linha não tem miolo. */
export const FILLABLE_TOOLS: ReadonlySet<PaintTool> = new Set<PaintTool>(
  SHAPE_TOOLS.filter((shape) => shape !== 'linha'),
);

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

/** Papéis na mesa ao mesmo tempo: o bastante para uma história em quadrinhos. */
export const MAX_PAPERS = 8;

/** A imagem colada ocupa no máximo esta fração da folha, centralizada. */
export const PASTED_IMAGE_SCALE = 0.8;

/**
 * Tamanho máximo da imagem colada guardada no rascunho, em caracteres do
 * data URL. Acima disso, o aparelho provavelmente nem consegue gravar.
 */
export const MAX_IMAGE_SOURCE_LENGTH = 3_000_000;

/** Qualidade da imagem colada guardada em WebP: leve no rascunho, sem diferença para os olhos. */
export const PASTED_IMAGE_QUALITY = 0.85;

/** Títulos sorteados quando a criança guarda sem escrever um nome. */
export const PAINT_FALLBACK_TITLES: readonly string[] = [
  'Meu quadro',
  'Pintura do Pedro',
  'Obra-prima',
  'Quadro colorido',
];
