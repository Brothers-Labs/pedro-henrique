import type { BlockDesign, FaceOption, PixelGrid } from '../models/custom-block.model';
import { createGrid, fillArea, type GridPoint, paintLine } from './pixel-grid';

/**
 * As ferramentas de "Criar bloco" aplicadas ao desenho do bloco.
 *
 * O "Escolher opção" diz que parte do bloco a criança está pintando: o bloco
 * todo, só o topo ou só os lados. Pintar o bloco todo usa o desenho dos lados
 * e copia o resultado para o topo — o bloco inteiro fica com o mesmo desenho,
 * que é o que "o bloco todo" quer dizer.
 */

/** O fundo de um bloco novo, da borracha e do limpar: o mesmo branco do Bloco branco. */
export const BLANK_COLOR = '#f7f7f7';

export type PaintTool = 'brush' | 'eraser' | 'bucket';

export function createBlankDesign(): BlockDesign {
  const blank = createGrid(BLANK_COLOR);

  return { top: blank, side: blank };
}

/** O quadro que aparece na tela para a opção escolhida. */
export function visibleGrid(design: BlockDesign, option: FaceOption): PixelGrid {
  return option === 'top' ? design.top : design.side;
}

/** Aplica uma mudança ao quadro da opção; devolve o mesmo desenho quando nada mudou. */
export function changeDesign(design: BlockDesign, option: FaceOption, change: (grid: PixelGrid) => PixelGrid): BlockDesign {
  const before = visibleGrid(design, option);
  const after = change(before);

  if (after === before) {
    return design;
  }

  switch (option) {
    case 'top':
      return { ...design, top: after };
    case 'sides':
      return { ...design, side: after };
    case 'all':
      return { top: after, side: after };
  }
}

/**
 * Um toque (ou um pedaço de traço, de `from` até `to`) com a ferramenta.
 *
 * O pincel e a borracha riscam a linha entre os pontos; o balde enche a área
 * do ponto tocado.
 */
export function applyTool(
  design: BlockDesign,
  option: FaceOption,
  tool: PaintTool,
  color: string,
  from: GridPoint,
  to: GridPoint,
): BlockDesign {
  switch (tool) {
    case 'brush':
      return changeDesign(design, option, (grid) => paintLine(grid, from, to, color));
    case 'eraser':
      return changeDesign(design, option, (grid) => paintLine(grid, from, to, BLANK_COLOR));
    case 'bucket':
      return changeDesign(design, option, (grid) => fillArea(grid, to, color));
  }
}

/** Limpar: a parte escolhida volta a ser branca. */
export function clearDesign(design: BlockDesign, option: FaceOption): BlockDesign {
  return changeDesign(design, option, (grid) => (grid.every((color) => color === BLANK_COLOR) ? grid : createGrid(BLANK_COLOR)));
}
