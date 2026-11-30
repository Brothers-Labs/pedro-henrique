import type { PaintHistory, PaintPapers } from '../models/paint.model';
import { createPaintHistory } from './paint-history';

/**
 * Papéis do quadro, como funções puras.
 *
 * Cada papel tem o próprio histórico: desfazer no papel 2 não mexe no papel 1.
 * Sempre existe pelo menos um papel na mesa — descartar o último deixa um
 * papel em branco no lugar dele.
 */

export function createPaintPapers(papers: readonly PaintHistory[] = [createPaintHistory()], index = 0): PaintPapers {
  const safePapers = papers.length > 0 ? papers : [createPaintHistory()];

  return { papers: safePapers, index: Math.min(Math.max(0, index), safePapers.length - 1) };
}

export function currentPaper(papers: PaintPapers): PaintHistory {
  return papers.papers[papers.index] ?? createPaintHistory();
}

/** Troca o histórico do papel na mesa e deixa os outros como estão. */
export function updateCurrentPaper(
  papers: PaintPapers,
  update: (history: PaintHistory) => PaintHistory,
): PaintPapers {
  return {
    ...papers,
    papers: papers.papers.map((history, index) => (index === papers.index ? update(history) : history)),
  };
}

export function canAddPaper(papers: PaintPapers, maxPapers: number): boolean {
  return papers.papers.length < maxPapers;
}

/** Põe um papel em branco logo depois do atual e passa para ele. */
export function addPaper(papers: PaintPapers, maxPapers: number): PaintPapers {
  if (!canAddPaper(papers, maxPapers)) {
    return papers;
  }

  const index = papers.index + 1;

  return {
    papers: [...papers.papers.slice(0, index), createPaintHistory(), ...papers.papers.slice(index)],
    index,
  };
}

/** Tira o papel da mesa; o vizinho da esquerda (ou o primeiro) passa a ser o atual. */
export function discardPaper(papers: PaintPapers): PaintPapers {
  if (papers.papers.length <= 1) {
    return createPaintPapers();
  }

  const remaining = papers.papers.filter((_, index) => index !== papers.index);

  return { papers: remaining, index: Math.max(0, papers.index - 1) };
}

export function selectPaper(papers: PaintPapers, index: number): PaintPapers {
  return index >= 0 && index < papers.papers.length ? { ...papers, index } : papers;
}
