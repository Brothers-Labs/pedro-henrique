import { BOARD_SIZE } from './board';
import { MAX_ENERGY } from './energy';
import { createInitialState, parseHarborState } from './harbor-state';
import { ORDER_SLOTS } from './kitchen';

const NOW = new Date(2026, 10, 30, 10, 0).getTime();
const ALWAYS_ZERO = (): number => 0;

describe('Pedro Harbor — jogo guardado', () => {
  let warn: jasmine.Spy;

  beforeEach(() => {
    warn = spyOn(console, 'warn');
  });

  it('começa com itens para a primeira junção, energia cheia e três pedidos', () => {
    const state = createInitialState(NOW, ALWAYS_ZERO);

    expect(state.board.length).toBe(BOARD_SIZE);
    expect(state.board[0]).toEqual(state.board[1]);
    expect(state.wallet).toEqual({ coins: 20, energy: MAX_ENERGY, gems: 10 });
    expect(state.orders.length).toBe(ORDER_SLOTS);
  });

  it('lê de volta exatamente o que foi guardado', () => {
    const state = { ...createInitialState(NOW, ALWAYS_ZERO), xp: 42, builtTaskIds: ['cais-tabuas'] };

    expect(parseHarborState(JSON.stringify(state), NOW, ALWAYS_ZERO)).toEqual(state);
  });

  it('começa um porto novo com JSON quebrado ou de outra versão, avisando no console', () => {
    const fresh = createInitialState(NOW, ALWAYS_ZERO);

    expect(parseHarborState('{quebrado', NOW, ALWAYS_ZERO)).toEqual(fresh);
    expect(parseHarborState(JSON.stringify({ version: 2 }), NOW, ALWAYS_ZERO)).toEqual(fresh);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(parseHarborState(null, NOW, ALWAYS_ZERO)).toEqual(fresh);
  });

  it('conserta só a parte estragada e guarda o resto', () => {
    const saved = {
      ...createInitialState(NOW, ALWAYS_ZERO),
      wallet: { coins: 500, energy: 3, gems: 7 },
      board: 'não é um tabuleiro',
      orders: [{ id: 'pedido-9', customerId: 'ninguem', recipeId: 'espetinho' }],
      builtTaskIds: ['cais-tabuas', 'tarefa-inventada', 'cais-tabuas'],
      profile: { name: '   ', avatar: '💣' },
      stats: { merges: -4, ordersDelivered: 2, tasksBuilt: 1.5, itemsCollected: 0 },
      lastDailyGiftDay: 'ontem',
      shopPurchases: { day: '2026-11-30', countByOfferId: { 'energia-100': 2, inventada: 5 } },
    };

    const state = parseHarborState(JSON.stringify(saved), NOW, ALWAYS_ZERO);

    expect(state.wallet).toEqual({ coins: 500, energy: 3, gems: 7 });
    expect(state.board).toEqual(createInitialState(NOW, ALWAYS_ZERO).board);
    expect(state.orders.length).toBe(ORDER_SLOTS);
    expect(state.orders.some((order) => order.id === 'pedido-9')).toBeFalse();
    expect(state.builtTaskIds).toEqual(['cais-tabuas']);
    expect(state.profile).toEqual({ name: 'Pedro', avatar: '🧒' });
    expect(state.stats).toEqual({ merges: 0, ordersDelivered: 2, tasksBuilt: 0, itemsCollected: 0 });
    expect(state.lastDailyGiftDay).toBeNull();
    expect(state.shopPurchases).toEqual({ day: '2026-11-30', countByOfferId: { 'energia-100': 2 } });
  });

  it('descarta itens desconhecidos ou de nível impossível no tabuleiro', () => {
    const board = Array.from({ length: BOARD_SIZE }, () => null) as unknown[];
    board[0] = { chainId: 'fish', level: 7 };
    board[1] = { chainId: 'dragao', level: 1 };
    board[2] = { chainId: 'gems', level: 3 };

    const state = parseHarborState(
      JSON.stringify({ ...createInitialState(NOW, ALWAYS_ZERO), board }),
      NOW,
      ALWAYS_ZERO,
    );

    expect(state.board.slice(0, 3)).toEqual([null, null, { chainId: 'gems', level: 3 }]);
  });
});
