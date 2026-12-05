import type { BlockDesign } from '../models/custom-block.model';
import { applyTool, BLANK_COLOR, clearDesign, createBlankDesign, visibleGrid } from './block-design';
import { colorAt, createGrid } from './pixel-grid';

const RED = '#e53935';
const BLUE = '#1e63d6';
const ORIGIN = { x: 0, y: 0 };

describe('Desenho do bloco no Criar bloco', () => {
  it('o bloco novo é todo branco, no topo e nos lados', () => {
    const design = createBlankDesign();

    expect([...design.top, ...design.side].every((color) => color === BLANK_COLOR)).toBeTrue();
  });

  it('"Só o topo" pinta o topo e deixa os lados como estavam', () => {
    const design = applyTool(createBlankDesign(), 'top', 'brush', RED, ORIGIN, ORIGIN);

    expect(colorAt(design.top, ORIGIN)).toBe(RED);
    expect(colorAt(design.side, ORIGIN)).toBe(BLANK_COLOR);
    expect(visibleGrid(design, 'top')).toBe(design.top);
  });

  it('"Só os lados" pinta os lados e deixa o topo como estava', () => {
    const design = applyTool(createBlankDesign(), 'sides', 'brush', RED, ORIGIN, ORIGIN);

    expect(colorAt(design.side, ORIGIN)).toBe(RED);
    expect(colorAt(design.top, ORIGIN)).toBe(BLANK_COLOR);
    expect(visibleGrid(design, 'sides')).toBe(design.side);
  });

  it('"O bloco todo" mostra os lados e deixa o topo com o mesmo desenho', () => {
    const topOnly = applyTool(createBlankDesign(), 'top', 'brush', BLUE, { x: 9, y: 9 }, { x: 9, y: 9 });
    const design = applyTool(topOnly, 'all', 'brush', RED, ORIGIN, ORIGIN);

    expect(visibleGrid(topOnly, 'all')).toBe(topOnly.side);
    expect(design.top).toBe(design.side);
    expect(colorAt(design.top, ORIGIN)).toBe(RED);
  });

  it('um toque que não muda nada devolve o mesmo desenho, mesmo com topo e lados diferentes', () => {
    const topOnly = applyTool(createBlankDesign(), 'top', 'brush', BLUE, ORIGIN, ORIGIN);

    expect(applyTool(topOnly, 'all', 'brush', BLANK_COLOR, { x: 3, y: 3 }, { x: 3, y: 3 })).toBe(topOnly);
  });

  it('o pincel risca o traço inteiro, de um ponto ao outro', () => {
    const design = applyTool(createBlankDesign(), 'sides', 'brush', RED, { x: 0, y: 2 }, { x: 15, y: 2 });

    expect(design.side.filter((color) => color === RED).length).toBe(16);
  });

  it('a borracha devolve o branco do fundo', () => {
    const painted = applyTool(createBlankDesign(), 'all', 'brush', RED, { x: 0, y: 0 }, { x: 3, y: 0 });
    const erased = applyTool(painted, 'all', 'eraser', RED, { x: 1, y: 0 }, { x: 2, y: 0 });

    expect([0, 1, 2, 3].map((x) => colorAt(erased.side, { x, y: 0 }))).toEqual([RED, BLANK_COLOR, BLANK_COLOR, RED]);
  });

  it('o balde enche a área tocada com a cor escolhida', () => {
    const design = applyTool(createBlankDesign(), 'top', 'bucket', BLUE, ORIGIN, { x: 7, y: 7 });

    expect(design.top.every((color) => color === BLUE)).toBeTrue();
    expect(design.side.every((color) => color === BLANK_COLOR)).toBeTrue();
  });

  it('limpar deixa branca só a parte escolhida', () => {
    const painted: BlockDesign = { top: createGrid(RED), side: createGrid(BLUE) };
    const cleared = clearDesign(painted, 'top');

    expect(cleared.top.every((color) => color === BLANK_COLOR)).toBeTrue();
    expect(cleared.side).toBe(painted.side);
    expect(clearDesign(createBlankDesign(), 'all')).withContext('já estava limpo').toEqual(createBlankDesign());
  });

  it('limpar o que já está branco não muda o desenho', () => {
    const blank = createBlankDesign();

    expect(clearDesign(blank, 'sides')).toBe(blank);
  });
});
