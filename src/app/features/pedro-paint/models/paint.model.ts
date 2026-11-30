import type { DrawingPoint, StampMark } from '../../../core/models/drawing.model';

/**
 * Modelos do Pedro Paint.
 *
 * O quadro é uma lista de marcas e não uma imagem pronta:
 * desfazer volta uma marca, o rascunho pesa alguns kilobytes e redesenhar a
 * folha inteira produz exatamente os mesmos pixels. Por isso nenhuma marca
 * guarda nada aleatório — o spray guarda a semente, não os pontinhos.
 */

/** Ferramentas que deixam um rastro enquanto o dedo arrasta. */
export type FreehandTool = 'lapis' | 'pincel' | 'arco-iris' | 'spray' | 'borracha';

/** Ferramentas que desenham uma figura entre o ponto inicial e o final. */
export type ShapeTool =
  | 'linha'
  | 'retangulo'
  | 'circulo'
  | 'oval'
  | 'triangulo'
  | 'triangulo-retangulo'
  | 'estrela'
  | 'coracao'
  | 'pentagono'
  | 'hexagono';

/** Ferramentas de um toque só. O conta-gotas copia a cor e não deixa marca. */
export type TapTool = 'balde' | 'carimbo' | 'conta-gotas';

export type PaintTool = FreehandTool | ShapeTool | TapTool;

/** Rastro do lápis, do pincel, do pincel arco-íris ou da borracha. */
export interface StrokeMark {
  readonly kind: 'traco';
  readonly tool: Exclude<FreehandTool, 'spray'>;
  readonly color: string;
  readonly size: number;
  readonly points: readonly DrawingPoint[];
}

/** Nuvem de tinta; os pontinhos nascem da semente, sempre os mesmos. */
export interface SprayMark {
  readonly kind: 'spray';
  readonly color: string;
  readonly size: number;
  readonly seed: number;
  readonly points: readonly DrawingPoint[];
}

export interface ShapeMark {
  readonly kind: 'forma';
  readonly shape: ShapeTool;
  readonly color: string;
  readonly size: number;
  readonly isFilled: boolean;
  readonly from: DrawingPoint;
  readonly to: DrawingPoint;
}

/** Balde de tinta: pinta a área da mesma cor em volta do toque. */
export interface FillMark {
  readonly kind: 'balde';
  readonly color: string;
  readonly point: DrawingPoint;
}

/**
 * Imagem colada na folha (Ctrl+V), já reduzida para caber nela.
 *
 * Guarda a própria imagem em `src` (data URL): é o único jeito de o rascunho
 * e o desfazer devolverem exatamente o que foi colado.
 */
export interface ImageMark {
  readonly kind: 'imagem';
  readonly src: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** O carimbo é o mesmo da prancheta: as figurinhas saem iguais nas duas telas. */
export type PaintMark = StrokeMark | SprayMark | ShapeMark | FillMark | StampMark | ImageMark;

/** Botão da caixa de ferramentas. */
export interface PaintToolOption {
  readonly id: PaintTool;
  readonly label: string;
  readonly emoji: string;
  /** Frase curta lida quando a ferramenta é escolhida. */
  readonly hint: string;
}

/** Histórico de quadros: a posição atual diz o que está na folha. */
export interface PaintHistory {
  readonly steps: readonly (readonly PaintMark[])[];
  readonly index: number;
}

/** Os papéis do quadro, cada um com o próprio histórico; `index` é o papel na mesa. */
export interface PaintPapers {
  readonly papers: readonly PaintHistory[];
  readonly index: number;
}
