import type { DrawingColor } from '../models/drawing.model';

/**
 * Cores, papel e carimbos do Pedro Paint.
 *
 * A paleta parte das cores do próprio site e acrescenta o que falta para
 * desenhar de verdade — preto, branco, marrom e tons de pele —, porque uma
 * criança que quer desenhar a família precisa de mais do que seis cores.
 */

/** Cor do papel; também é a cor com que a borracha pinta. */
export const PAPER_COLOR = '#ffffff';

export const DRAWING_COLORS: readonly DrawingColor[] = [
  { value: '#2a2350', label: 'Preto' },
  { value: '#ff4f9a', label: 'Rosa' },
  { value: '#e01b45', label: 'Vermelho' },
  { value: '#f4772e', label: 'Laranja' },
  { value: '#ffb703', label: 'Amarelo' },
  { value: '#12b886', label: 'Verde' },
  { value: '#0b7a52', label: 'Verde escuro' },
  { value: '#2ba8e0', label: 'Azul' },
  { value: '#1b5fbe', label: 'Azul escuro' },
  { value: '#7b52d3', label: 'Roxo' },
  { value: '#8b5a2b', label: 'Marrom' },
  { value: '#f3c6a5', label: 'Pele clara' },
  { value: '#a9714b', label: 'Pele média' },
  { value: '#5c3a21', label: 'Pele escura' },
  { value: '#9aa5b1', label: 'Cinza' },
  { value: PAPER_COLOR, label: 'Branco' },
];

/** Figurinhas carimbáveis com um toque. */
export const DRAWING_STAMPS: readonly string[] = [
  '🦖',
  '🚀',
  '⭐',
  '❤️',
  '🌈',
  '⚽',
  '🐶',
  '🌸',
  '☀️',
  '🍕',
  '🎈',
  '😀',
];
