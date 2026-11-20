import type { DrawingPoint, StampMark } from '../../../core/models/drawing.model';

/**
 * Modelos do Pedro Paint.
 *
 * Como na prancheta, o quadro é uma lista de marcas e não uma imagem pronta:
 * desfazer volta uma marca, o rascunho pesa alguns kilobytes e redesenhar a
 * folha inteira produz exatamente os mesmos pixels. Por isso nenhuma marca
 * guarda nada aleatório — o spray guarda a semente, não os pontinhos.
 */

/** Ferramentas que deixam um rastro enquanto o dedo arrasta. */
export type FreehandTool = 'lapis' | 'pincel' | 'arco-iris' | 'spray' | 'borracha';

/** Ferramentas que desenham uma figura entre o ponto inicial e o final. */
export type ShapeTool = 'linha' | 'retangulo' | 'circulo';

/** Ferramentas de um toque só. */
export type TapTool = 'balde' | 'carimbo';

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

/** O carimbo é o mesmo da prancheta: as figurinhas saem iguais nas duas telas. */
export type PaintMark = StrokeMark | SprayMark | ShapeMark | FillMark | StampMark;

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
