/**
 * Desfazer e refazer, como funções puras.
 *
 * Cada passo guarda o desenho inteiro. Os quadros são imutáveis e um passo
 * reaproveita o quadro da face que não mudou, então guardar dezenas de passos
 * custa pouco — e limpar se desfaz do mesmo jeito que uma pincelada.
 */

/** Passos guardados: o bastante para voltar atrás sem medo, sem crescer para sempre. */
export const MAX_HISTORY_STEPS = 50;

export interface EditHistory<TStep> {
  readonly steps: readonly TStep[];
  readonly index: number;
}

export function createHistory<TStep>(initial: TStep): EditHistory<TStep> {
  return { steps: [initial], index: 0 };
}

export function currentStep<TStep>(history: EditHistory<TStep>): TStep {
  return history.steps[history.index];
}

export function canUndo<TStep>(history: EditHistory<TStep>): boolean {
  return history.index > 0;
}

export function canRedo<TStep>(history: EditHistory<TStep>): boolean {
  return history.index < history.steps.length - 1;
}

/** Grava um passo novo, descarta o que tinha sido desfeito e esquece o mais antigo. Repetir o passo atual não grava nada. */
export function pushStep<TStep>(history: EditHistory<TStep>, step: TStep, maxSteps = MAX_HISTORY_STEPS): EditHistory<TStep> {
  if (step === currentStep(history)) {
    return history;
  }

  const steps = [...history.steps.slice(0, history.index + 1), step].slice(-maxSteps);

  return { steps, index: steps.length - 1 };
}

export function undo<TStep>(history: EditHistory<TStep>): EditHistory<TStep> {
  return canUndo(history) ? { ...history, index: history.index - 1 } : history;
}

export function redo<TStep>(history: EditHistory<TStep>): EditHistory<TStep> {
  return canRedo(history) ? { ...history, index: history.index + 1 } : history;
}
