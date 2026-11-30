import type { PaintMark, PaintPapers } from '../models/paint.model';
import { createPaintHistory, currentMarks, pushPaintStep, undoPaintStep } from './paint-history';
import {
  addPaper,
  canAddPaper,
  createPaintPapers,
  currentPaper,
  discardPaper,
  selectPaper,
  updateCurrentPaper,
} from './paint-papers';

const DOT: PaintMark = { kind: 'balde', color: '#ff0000', point: { x: 1, y: 1 } };
const STAMP: PaintMark = { kind: 'carimbo', emoji: '⭐', size: 10, point: { x: 2, y: 2 } };

function paintOn(papers: PaintPapers, mark: PaintMark): PaintPapers {
  return updateCurrentPaper(papers, (history) => pushPaintStep(history, [...currentMarks(history), mark], 50));
}

function marksOf(papers: PaintPapers): readonly (readonly PaintMark[])[] {
  return papers.papers.map((history) => currentMarks(history));
}

describe('papéis do Pedro Paint', () => {
  it('começa com um papel em branco na mesa', () => {
    const papers = createPaintPapers();

    expect(papers.papers.length).toBe(1);
    expect(papers.index).toBe(0);
    expect(currentMarks(currentPaper(papers))).toEqual([]);
  });

  it('papel novo entra logo depois do atual, em branco, e passa a ser o da mesa', () => {
    const first = paintOn(createPaintPapers(), DOT);
    const second = addPaper(first, 8);

    expect(second.index).toBe(1);
    expect(marksOf(second)).toEqual([[DOT], []]);

    const between = addPaper(selectPaper(paintOn(second, STAMP), 0), 8);

    expect(between.index).toBe(1);
    expect(marksOf(between)).toEqual([[DOT], [], [STAMP]]);
  });

  it('não passa do limite de papéis', () => {
    let papers = createPaintPapers();

    for (let count = 1; count < 3; count += 1) {
      papers = addPaper(papers, 3);
    }

    expect(canAddPaper(papers, 3)).toBeFalse();
    expect(addPaper(papers, 3)).toBe(papers);
  });

  it('cada papel tem o próprio desfazer', () => {
    const papers = paintOn(addPaper(paintOn(createPaintPapers(), DOT), 8), STAMP);
    const undone = updateCurrentPaper(papers, undoPaintStep);

    expect(marksOf(undone)).toEqual([[DOT], []]);
  });

  it('descartar tira o papel da mesa e mostra o vizinho da esquerda', () => {
    const papers = paintOn(addPaper(paintOn(createPaintPapers(), DOT), 8), STAMP);
    const discarded = discardPaper(papers);

    expect(marksOf(discarded)).toEqual([[DOT]]);
    expect(discarded.index).toBe(0);
    expect(discardPaper(selectPaper(papers, 0))).toEqual({ papers: [papers.papers[1]], index: 0 });
  });

  it('descartar o único papel deixa um papel em branco no lugar', () => {
    const discarded = discardPaper(paintOn(createPaintPapers(), DOT));

    expect(marksOf(discarded)).toEqual([[]]);
    expect(discarded.index).toBe(0);
  });

  it('escolher um papel que não existe não muda nada', () => {
    const papers = addPaper(createPaintPapers(), 8);

    expect(selectPaper(papers, 5)).toBe(papers);
    expect(selectPaper(papers, -1)).toBe(papers);
    expect(selectPaper(papers, 0).index).toBe(0);
  });

  it('montar os papéis protege contra lista vazia e posição fora da lista', () => {
    expect(createPaintPapers([]).papers.length).toBe(1);
    expect(createPaintPapers([createPaintHistory(), createPaintHistory()], 9).index).toBe(1);
    expect(createPaintPapers([createPaintHistory()], -2).index).toBe(0);
  });
});
