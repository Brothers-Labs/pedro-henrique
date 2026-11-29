import type { PaintHistory, PaintMark } from '../models/paint.model';

/**
 * Histórico do quadro, como funções puras.
 *
 * Cada passo guarda a lista inteira de marcas. São só referências para as
 * mesmas marcas, então guardar 50 passos custa quase nada — e desfazer,
 * refazer e até limpar a folha funcionam todos do mesmo jeito.
 */

export function createPaintHistory(initialMarks: readonly PaintMark[] = []): PaintHistory {
  // Um rascunho recuperado entra como segundo passo: dá para desfazê-lo.
  return initialMarks.length > 0
    ? { steps: [[], initialMarks], index: 1 }
    : { steps: [[]], index: 0 };
}

export function currentMarks(history: PaintHistory): readonly PaintMark[] {
  return history.steps[history.index] ?? [];
}

export function canUndo(history: PaintHistory): boolean {
  return history.index > 0;
}

export function canRedo(history: PaintHistory): boolean {
  return history.index < history.steps.length - 1;
}

/** Grava um passo novo, descarta o que havia sido desfeito e esquece o mais antigo. */
export function pushPaintStep(
  history: PaintHistory,
  marks: readonly PaintMark[],
  maxSteps: number,
): PaintHistory {
  const steps = [...history.steps.slice(0, history.index + 1), marks].slice(-maxSteps);

  return { steps, index: steps.length - 1 };
}

export function undoPaintStep(history: PaintHistory): PaintHistory {
  return canUndo(history) ? { ...history, index: history.index - 1 } : history;
}

export function redoPaintStep(history: PaintHistory): PaintHistory {
  return canRedo(history) ? { ...history, index: history.index + 1 } : history;
}
