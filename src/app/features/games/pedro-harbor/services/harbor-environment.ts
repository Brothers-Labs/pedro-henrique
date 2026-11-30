import { InjectionToken } from '@angular/core';

/** Sorteio do porto (geradores, pedidos, pergunta do adulto). Os testes trocam por um previsível. */
export const HARBOR_RANDOM = new InjectionToken<() => number>('HARBOR_RANDOM', {
  providedIn: 'root',
  factory: () => Math.random,
});

/** Relógio do porto (energia, eventos, presente do dia). Os testes trocam por um fixo. */
export const HARBOR_CLOCK = new InjectionToken<() => number>('HARBOR_CLOCK', {
  providedIn: 'root',
  factory: () => Date.now,
});
