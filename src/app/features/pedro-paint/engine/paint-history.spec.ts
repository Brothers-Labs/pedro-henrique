import type { PaintMark } from '../models/paint.model';
import {
  canRedo,
  canUndo,
  createPaintHistory,
  currentMarks,
  pushPaintStep,
  redoPaintStep,
  undoPaintStep,
} from './paint-history';

const fill = (x: number): PaintMark => ({ kind: 'balde', color: '#ff0000', point: { x, y: 0 } });

describe('histórico do Pedro Paint', () => {
  it('começa com a folha em branco e nada para desfazer ou refazer', () => {
    const history = createPaintHistory();

    expect(currentMarks(history)).toEqual([]);
    expect(canUndo(history)).toBeFalse();
    expect(canRedo(history)).toBeFalse();
  });

  it('um rascunho recuperado pode ser desfeito até a folha em branco', () => {
    const history = createPaintHistory([fill(1)]);

    expect(currentMarks(history)).toEqual([fill(1)]);
    expect(currentMarks(undoPaintStep(history))).toEqual([]);
  });

  it('desfaz e refaz passo a passo', () => {
    let history = createPaintHistory();
    history = pushPaintStep(history, [fill(1)], 10);
    history = pushPaintStep(history, [fill(1), fill(2)], 10);

    history = undoPaintStep(history);
    expect(currentMarks(history)).toEqual([fill(1)]);
    expect(canRedo(history)).toBeTrue();

    history = redoPaintStep(history);
    expect(currentMarks(history)).toEqual([fill(1), fill(2)]);
    expect(canRedo(history)).toBeFalse();
  });

  it('pintar depois de desfazer descarta o que tinha sido desfeito', () => {
    let history = pushPaintStep(createPaintHistory(), [fill(1)], 10);
    history = undoPaintStep(history);
    history = pushPaintStep(history, [fill(3)], 10);

    expect(currentMarks(history)).toEqual([fill(3)]);
    expect(canRedo(history)).toBeFalse();
    expect(history.steps.length).toBe(2);
  });

  it('esquece o passo mais antigo quando passa do limite', () => {
    let history = createPaintHistory();

    for (let step = 1; step <= 5; step += 1) {
      history = pushPaintStep(history, [fill(step)], 3);
    }

    expect(history.steps.length).toBe(3);
    expect(currentMarks(history)).toEqual([fill(5)]);
  });

  it('desfazer e refazer nos limites devolvem o mesmo histórico', () => {
    const history = createPaintHistory();

    expect(undoPaintStep(history)).toBe(history);
    expect(redoPaintStep(history)).toBe(history);
  });
});
