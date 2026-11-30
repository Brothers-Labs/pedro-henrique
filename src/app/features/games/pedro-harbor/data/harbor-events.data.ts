import type { HarborEvent } from '../models/harbor.model';

/** Eventos do porto. Um por semana, em rodízio, na ordem desta lista. */
export const HARBOR_EVENTS: readonly HarborEvent[] = [
  {
    id: 'festa-dos-barcos',
    name: 'Festa dos Barcos',
    emoji: '⛵',
    description: 'O porto está em festa! Cada pedido entregue na cozinha vale 1 ponto.',
    goal: { kind: 'deliver-orders' },
    tiers: [
      { points: 3, reward: { currency: 'coins', amount: 30 } },
      { points: 6, reward: { currency: 'energy', amount: 25 } },
      { points: 10, reward: { currency: 'gems', amount: 5 } },
      { points: 15, reward: { currency: 'coins', amount: 120 } },
    ],
  },
  {
    id: 'semana-da-pescaria',
    name: 'Semana da Pescaria',
    emoji: '🎣',
    description: 'Hora de pescar! Cada vez que você junta dois peixes, ganha 1 ponto.',
    goal: { kind: 'merge-chain', chainId: 'fish' },
    tiers: [
      { points: 5, reward: { currency: 'coins', amount: 30 } },
      { points: 12, reward: { currency: 'energy', amount: 25 } },
      { points: 20, reward: { currency: 'gems', amount: 5 } },
      { points: 30, reward: { currency: 'gems', amount: 10 } },
    ],
  },
  {
    id: 'feira-da-horta',
    name: 'Feira da Horta',
    emoji: '🥕',
    description: 'A feira chegou! Cada vez que você junta duas plantas da horta, ganha 1 ponto.',
    goal: { kind: 'merge-chain', chainId: 'garden' },
    tiers: [
      { points: 5, reward: { currency: 'coins', amount: 30 } },
      { points: 12, reward: { currency: 'energy', amount: 25 } },
      { points: 20, reward: { currency: 'gems', amount: 5 } },
      { points: 30, reward: { currency: 'gems', amount: 10 } },
    ],
  },
  {
    id: 'mutirao-do-porto',
    name: 'Mutirão do Porto',
    emoji: '🔨',
    description: 'Todo mundo ajudando! Cada reforma feita no porto vale 1 ponto.',
    goal: { kind: 'build-tasks' },
    tiers: [
      { points: 1, reward: { currency: 'energy', amount: 25 } },
      { points: 2, reward: { currency: 'coins', amount: 50 } },
      { points: 4, reward: { currency: 'gems', amount: 5 } },
      { points: 6, reward: { currency: 'gems', amount: 10 } },
    ],
  },
];
