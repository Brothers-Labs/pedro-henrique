import { canRedo, canUndo, createHistory, currentStep, pushStep, redo, undo } from './edit-history';

describe('Desfazer e refazer do Criar bloco', () => {
  it('começa sem nada para desfazer nem refazer', () => {
    const history = createHistory('branco');

    expect(currentStep(history)).toBe('branco');
    expect(canUndo(history)).toBeFalse();
    expect(canRedo(history)).toBeFalse();
  });

  it('desfaz e refaz na ordem dos passos', () => {
    const history = pushStep(pushStep(createHistory('branco'), 'pincel'), 'balde');

    expect(currentStep(undo(history))).toBe('pincel');
    expect(currentStep(undo(undo(history)))).toBe('branco');
    expect(currentStep(redo(undo(undo(history))))).toBe('pincel');
    expect(canRedo(undo(history))).toBeTrue();
  });

  it('não passa do começo nem do fim', () => {
    const history = createHistory('branco');

    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });

  it('um passo novo depois de desfazer descarta o que tinha sido desfeito', () => {
    const history = pushStep(undo(pushStep(createHistory('branco'), 'pincel')), 'borracha');

    expect(currentStep(history)).toBe('borracha');
    expect(canRedo(history)).toBeFalse();
    expect(currentStep(undo(history))).toBe('branco');
  });

  it('repetir o passo atual não grava nada', () => {
    const history = createHistory('branco');

    expect(pushStep(history, 'branco')).toBe(history);
  });

  it('esquece o passo mais antigo quando passa do limite', () => {
    let history = createHistory(0);

    for (let step = 1; step <= 5; step += 1) {
      history = pushStep(history, step, 3);
    }

    expect(history.steps).toEqual([3, 4, 5]);
    expect(currentStep(undo(undo(history)))).toBe(3);
    expect(canUndo(undo(undo(history)))).toBeFalse();
  });
});
