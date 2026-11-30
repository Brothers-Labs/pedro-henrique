/**
 * Conta de multiplicar que um adulto resolve de cabeça e uma criança pequena
 * ainda não: é o portão antes de qualquer pagamento em reais.
 */
export interface AdultQuestion {
  readonly first: number;
  readonly second: number;
}

const MIN_FACTOR = 6;
const MAX_FACTOR = 9;

export function createAdultQuestion(random: () => number): AdultQuestion {
  return { first: randomFactor(random), second: randomFactor(random) };
}

/** Aceita a resposta digitada com espaços em volta; qualquer outra coisa é errada. */
export function isAdultAnswerCorrect(question: AdultQuestion, answer: string): boolean {
  const trimmed = answer.trim();

  return /^\d+$/.test(trimmed) && Number(trimmed) === question.first * question.second;
}

function randomFactor(random: () => number): number {
  const span = MAX_FACTOR - MIN_FACTOR + 1;

  return MIN_FACTOR + Math.min(span - 1, Math.floor(random() * span));
}
