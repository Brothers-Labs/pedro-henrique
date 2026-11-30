import { HARBOR_AREAS } from '../data/harbor-areas.data';
import { HARBOR_EVENTS } from '../data/harbor-events.data';
import { findRecipe } from '../data/harbor-kitchen.data';
import type { BoardItem, HarborResult, HarborState } from '../models/harbor.model';
import { createAdultQuestion, isAdultAnswerCorrect } from './adult-question';
import { BOARD_SIZE, canMerge, createEmptyBoard, moveItem, placeItem, removeItems } from './board';
import { collectItem, moveOnBoard, rollGeneratorDrop, useGenerator } from './board-actions';
import { buildTask, isAreaUnlocked } from './construction';
import { ENERGY_REFILL_MS, MAX_ENERGY, nextEnergyInMs, refillEnergy } from './energy';
import { activeEvent, claimEventTier, recordEventTrigger } from './events';
import { describeRemainingTime, describeReward } from './format';
import { createInitialState } from './harbor-state';
import { canCook, deliverOrder, fillOrders, ORDER_SLOTS, orderReward } from './kitchen';
import { levelForXp, levelProgress } from './level';
import { buyOffer, claimDailyGift, creditGemPurchases, currentOfferPrice } from './shop';
import { findShopOffer } from '../data/harbor-shop.data';

/** Uma segunda-feira, às dez da manhã. */
const NOW = new Date(2026, 10, 30, 10, 0).getTime();
const ALWAYS_ZERO = (): number => 0;
const FISH_1: BoardItem = { chainId: 'fish', level: 1 };
const FISH_2: BoardItem = { chainId: 'fish', level: 2 };

/** Porto novo com o tabuleiro vazio e as peças pedidas nas primeiras casas. */
function stateWith(items: readonly BoardItem[] = [], overrides: Partial<HarborState> = {}): HarborState {
  const board = [...createEmptyBoard()];
  items.forEach((item, index) => (board[index] = item));

  return { ...createInitialState(NOW, ALWAYS_ZERO), board, ...overrides };
}

function expectOk(result: HarborResult): HarborState {
  if (!result.ok) {
    throw new Error(`Esperava sucesso, veio "${result.reason}".`);
  }

  return result.state;
}

describe('Pedro Harbor — tabuleiro', () => {
  it('junta dois itens iguais no degrau seguinte', () => {
    const board = stateWith([FISH_1, FISH_1]).board;
    const move = moveItem(board, 0, 1);

    expect(move.kind).toBe('merged');
    expect(move.kind === 'merged' ? move.board[1] : null).toEqual(FISH_2);
    expect(move.kind === 'merged' ? move.board[0] : undefined).toBeNull();
  });

  it('não junta itens no último degrau: eles trocam de lugar', () => {
    const top: BoardItem = { chainId: 'fish', level: 6 };

    expect(canMerge(top, top)).toBeFalse();
    expect(moveItem(stateWith([top, top]).board, 0, 1).kind).toBe('swapped');
  });

  it('leva o item para a casa vazia e ignora jogadas sem item ou fora do tabuleiro', () => {
    const board = stateWith([FISH_1]).board;

    expect(moveItem(board, 0, 5).kind).toBe('moved');
    expect(moveItem(board, 3, 4).kind).toBe('none');
    expect(moveItem(board, 0, BOARD_SIZE).kind).toBe('none');
    expect(moveItem(board, 0, 0).kind).toBe('none');
  });

  it('põe itens na primeira casa vazia e avisa quando o tabuleiro está cheio', () => {
    const full = Array.from({ length: BOARD_SIZE }, () => FISH_1);

    expect(placeItem(createEmptyBoard(), FISH_2)?.[0]).toEqual(FISH_2);
    expect(placeItem(full, FISH_2)).toBeNull();
  });

  it('tira um item de cada da lista, ou nada quando falta algum', () => {
    const board = stateWith([FISH_1, FISH_2]).board;

    expect(removeItems(board, [FISH_1])?.[0]).toBeNull();
    expect(removeItems(board, [FISH_1, FISH_1])).toBeNull();
  });
});

describe('Pedro Harbor — geradores e coleta', () => {
  it('sorteia prêmios raros primeiro e, no resto, o ingrediente do gerador', () => {
    expect(rollGeneratorDrop('fish', 0)).toEqual({ chainId: 'coins', level: 1 });
    expect(rollGeneratorDrop('fish', 0.07)).toEqual({ chainId: 'energy', level: 1 });
    expect(rollGeneratorDrop('fish', 0.11)).toEqual({ chainId: 'gems', level: 1 });
    expect(rollGeneratorDrop('fish', 0.2)).toEqual(FISH_2);
    expect(rollGeneratorDrop('fish', 0.9)).toEqual(FISH_1);
  });

  it('gasta 1 de energia e solta o item no tabuleiro', () => {
    const state = expectOk(useGenerator(stateWith(), 'garden', () => 0.9));

    expect(state.wallet.energy).toBe(MAX_ENERGY - 1);
    expect(state.board[0]).toEqual({ chainId: 'garden', level: 1 });
  });

  it('não usa gerador sem energia, com o tabuleiro cheio ou ainda trancado', () => {
    const noEnergy = stateWith([], { wallet: { coins: 0, energy: 0, gems: 0 } });
    const fullBoard = { ...stateWith(), board: Array.from({ length: BOARD_SIZE }, () => FISH_1) };

    expect(useGenerator(noEnergy, 'fish', ALWAYS_ZERO)).toEqual({ ok: false, reason: 'no-energy' });
    expect(useGenerator(fullBoard, 'fish', ALWAYS_ZERO)).toEqual({ ok: false, reason: 'board-full' });
    expect(useGenerator(stateWith(), 'orchard', ALWAYS_ZERO)).toEqual({ ok: false, reason: 'locked' });
  });

  it('juntar dá XP e conta na estatística', () => {
    const state = expectOk(moveOnBoard(stateWith([FISH_1, FISH_1]), 0, 1, NOW));

    expect(state.xp).toBe(1);
    expect(state.stats.merges).toBe(1);
  });

  it('coleta prêmios e recusa ingredientes', () => {
    const state = expectOk(collectItem(stateWith([{ chainId: 'gems', level: 2 }]), 0));

    expect(state.wallet.gems).toBe(10 + 3);
    expect(state.board[0]).toBeNull();
    expect(state.stats.itemsCollected).toBe(1);
    expect(collectItem(stateWith([FISH_1]), 0)).toEqual({ ok: false, reason: 'not-available' });
  });
});

describe('Pedro Harbor — energia e nível', () => {
  it('devolve 1 de energia a cada intervalo, sem passar do máximo', () => {
    const tired = stateWith([], { wallet: { coins: 0, energy: 10, gems: 0 }, energyUpdatedAt: NOW });
    const later = refillEnergy(tired, NOW + 3 * ENERGY_REFILL_MS + 500);

    expect(later.wallet.energy).toBe(13);
    expect(later.energyUpdatedAt).toBe(NOW + 3 * ENERGY_REFILL_MS);
    expect(nextEnergyInMs(later, NOW + 3 * ENERGY_REFILL_MS + 500)).toBe(ENERGY_REFILL_MS - 500);
    expect(refillEnergy(tired, NOW + 1000 * ENERGY_REFILL_MS).wallet.energy).toBe(MAX_ENERGY);
  });

  it('mantém a energia comprada acima do máximo e recomeça a conta se o relógio voltar', () => {
    const rich = stateWith([], { wallet: { coins: 0, energy: 250, gems: 0 }, energyUpdatedAt: NOW });

    expect(refillEnergy(rich, NOW + 10 * ENERGY_REFILL_MS).wallet.energy).toBe(250);
    expect(nextEnergyInMs(rich, NOW)).toBeNull();

    const tired = stateWith([], { wallet: { coins: 0, energy: 10, gems: 0 }, energyUpdatedAt: NOW });
    expect(refillEnergy(tired, NOW - 60_000).energyUpdatedAt).toBe(NOW - 60_000);
  });

  it('cada nível pede 20 XP a mais que o anterior', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(19)).toBe(1);
    expect(levelForXp(20)).toBe(2);
    expect(levelProgress(65)).toEqual({ level: 3, xpInLevel: 5, xpNeeded: 60 });
  });
});

describe('Pedro Harbor — cozinha', () => {
  it('abre sempre três pedidos, sem repetir prato quando há outros', () => {
    const state = fillOrders(stateWith([], { orders: [] }), ALWAYS_ZERO);
    const recipeIds = state.orders.map((order) => order.recipeId);

    expect(state.orders.length).toBe(ORDER_SLOTS);
    expect(new Set(recipeIds).size).toBe(ORDER_SLOTS);
    expect(state.orders.every((order) => findRecipe(order.recipeId)!.unlockLevel === 1)).toBeTrue();
  });

  it('paga mais pelos ingredientes de degrau mais alto', () => {
    expect(orderReward(findRecipe('espetinho')!)).toEqual({ coins: 8, xp: 4 });
    expect(orderReward(findRecipe('sopa')!)).toEqual({ coins: 24, xp: 10 });
  });

  it('entrega o pedido, tira os ingredientes, paga e abre outro pedido', () => {
    const start = stateWith([FISH_2], {
      orders: [{ id: 'pedido-1', customerId: 'dona-mare', recipeId: 'espetinho' }],
    });

    expect(canCook(start.board, findRecipe('espetinho')!)).toBeTrue();

    const state = expectOk(deliverOrder(start, 'pedido-1', ALWAYS_ZERO, NOW));

    expect(state.board[0]).toBeNull();
    expect(state.wallet.coins).toBe(start.wallet.coins + 8);
    expect(state.xp).toBe(4);
    expect(state.stats.ordersDelivered).toBe(1);
    expect(state.orders.length).toBe(ORDER_SLOTS);
    expect(state.orders.some((order) => order.id === 'pedido-1')).toBeFalse();
  });

  it('não entrega sem os ingredientes nem pedido que não existe', () => {
    const start = stateWith([], { orders: [{ id: 'pedido-1', customerId: 'dona-mare', recipeId: 'espetinho' }] });

    expect(deliverOrder(start, 'pedido-1', ALWAYS_ZERO, NOW)).toEqual({ ok: false, reason: 'missing-items' });
    expect(deliverOrder(start, 'pedido-9', ALWAYS_ZERO, NOW)).toEqual({ ok: false, reason: 'not-available' });
  });
});

describe('Pedro Harbor — construção', () => {
  const [firstTask] = HARBOR_AREAS[0].tasks;

  it('reforma com moedas, dá XP e não repete', () => {
    const state = expectOk(buildTask(stateWith([], { wallet: { coins: 100, energy: 0, gems: 0 } }), firstTask.id, NOW));

    expect(state.wallet.coins).toBe(100 - firstTask.costInCoins);
    expect(state.builtTaskIds).toEqual([firstTask.id]);
    expect(state.xp).toBe(3);
    expect(buildTask(state, firstTask.id, NOW)).toEqual({ ok: false, reason: 'already-done' });
  });

  it('pede moedas suficientes e a área anterior pronta', () => {
    const poor = stateWith([], { wallet: { coins: 0, energy: 0, gems: 0 } });
    const rich = stateWith([], { wallet: { coins: 10_000, energy: 0, gems: 0 } });

    expect(buildTask(poor, firstTask.id, NOW)).toEqual({ ok: false, reason: 'not-enough-coins' });
    expect(buildTask(rich, HARBOR_AREAS[1].tasks[0].id, NOW)).toEqual({ ok: false, reason: 'locked' });
    expect(buildTask(rich, 'nao-existe', NOW)).toEqual({ ok: false, reason: 'not-available' });
    expect(isAreaUnlocked(HARBOR_AREAS[0].tasks.map((task) => task.id), 1)).toBeTrue();
  });
});

describe('Pedro Harbor — eventos', () => {
  const rotationStart = new Date(2026, 0, 5, 12).getTime();

  it('troca de evento toda segunda-feira, em rodízio', () => {
    const first = activeEvent(rotationStart);
    const second = activeEvent(rotationStart + 7 * 24 * 60 * 60 * 1000);

    expect(first.event.id).toBe(HARBOR_EVENTS[0].id);
    expect(second.event.id).toBe(HARBOR_EVENTS[1].id);
    expect(first.endsAt).toBe(new Date(2026, 0, 12).getTime());
    expect(activeEvent(rotationStart + HARBOR_EVENTS.length * 7 * 24 * 60 * 60 * 1000).event.id).toBe(HARBOR_EVENTS[0].id);
  });

  it('conta ponto só no que o evento pede e libera o prêmio de cada degrau uma vez', () => {
    const festival = HARBOR_EVENTS[0];
    let state = stateWith();

    state = recordEventTrigger(state, { kind: 'task-built' }, rotationStart);
    expect(state.event).toBeNull();

    for (let delivered = 0; delivered < festival.tiers[0].points; delivered += 1) {
      state = recordEventTrigger(state, { kind: 'order-delivered' }, rotationStart);
    }

    const claimed = expectOk(claimEventTier(state, 0, rotationStart));

    expect(claimed.wallet.coins).toBe(state.wallet.coins + festival.tiers[0].reward.amount);
    expect(claimEventTier(claimed, 0, rotationStart)).toEqual({ ok: false, reason: 'already-done' });
    expect(claimEventTier(claimed, 1, rotationStart)).toEqual({ ok: false, reason: 'locked' });
  });

  it('recomeça a barra quando a semana muda', () => {
    const state = recordEventTrigger(stateWith(), { kind: 'order-delivered' }, rotationStart);
    const nextFestival = rotationStart + HARBOR_EVENTS.length * 7 * 24 * 60 * 60 * 1000;

    expect(recordEventTrigger(state, { kind: 'order-delivered' }, nextFestival).event?.points).toBe(1);
  });
});

describe('Pedro Harbor — loja', () => {
  const energyOffer = findShopOffer('energia-100')!;

  it('cobra 10 joias por 100 de energia e dobra o preço a cada compra do dia', () => {
    let state = stateWith([], { wallet: { coins: 0, energy: 0, gems: 100 } });

    expect(currentOfferPrice(state, energyOffer, NOW)).toBe(10);
    state = expectOk(buyOffer(state, 'energia-100', NOW));
    expect(state.wallet).toEqual({ coins: 0, energy: 100, gems: 90 });
    expect(currentOfferPrice(state, energyOffer, NOW)).toBe(20);
    state = expectOk(buyOffer(state, 'energia-100', NOW));
    expect(currentOfferPrice(state, energyOffer, NOW)).toBe(40);
    expect(currentOfferPrice(state, energyOffer, NOW + 24 * 60 * 60 * 1000)).toBe(10);
  });

  it('o baú de energia custa 24 joias e o saco de moedas não dobra', () => {
    const state = stateWith([], { wallet: { coins: 0, energy: 0, gems: 100 } });
    const coinsOffer = findShopOffer('saco-de-moedas')!;

    expect(currentOfferPrice(state, findShopOffer('bau-de-energia')!, NOW)).toBe(24);
    expect(currentOfferPrice(expectOk(buyOffer(state, coinsOffer.id, NOW)), coinsOffer, NOW)).toBe(10);
  });

  it('recusa compra sem joias e entrega itens no tabuleiro', () => {
    const poor = stateWith([], { wallet: { coins: 0, energy: 0, gems: 0 } });
    const bought = expectOk(buyOffer(stateWith([], { wallet: { coins: 0, energy: 0, gems: 4 } }), 'peixe-colorido', NOW));

    expect(buyOffer(poor, 'energia-100', NOW)).toEqual({ ok: false, reason: 'not-enough-gems' });
    expect(bought.board[0]).toEqual({ chainId: 'fish', level: 3 });
  });

  it('dá o presente uma vez por dia', () => {
    const state = expectOk(claimDailyGift(stateWith(), NOW));

    expect(state.wallet.energy).toBe(MAX_ENERGY + 15);
    expect(claimDailyGift(state, NOW + 60_000)).toEqual({ ok: false, reason: 'already-done' });
    expect(claimDailyGift(state, NOW + 24 * 60 * 60 * 1000).ok).toBeTrue();
  });

  it('credita cada compra em reais uma vez só e ignora pacotes desconhecidos', () => {
    const purchases = [
      { id: 'compra-1', productId: 'harbor-gems-50' },
      { id: 'compra-2', productId: 'harbor-gems-100' },
      { id: 'compra-3', productId: 'pacote-inventado' },
    ];
    const first = creditGemPurchases(stateWith(), purchases);
    const again = creditGemPurchases(first.state, purchases);

    expect(first.creditedGems).toBe(150);
    expect(first.state.wallet.gems).toBe(10 + 150);
    expect(again.creditedGems).toBe(0);
    expect(again.state).toBe(first.state);
  });
});

describe('Pedro Harbor — textos e portão do adulto', () => {
  it('escreve prêmios e tempos no singular e no plural', () => {
    expect(describeReward({ currency: 'gems', amount: 1 })).toBe('1 joia');
    expect(describeReward({ currency: 'coins', amount: 1500 })).toBe('1.500 moedas');
    expect(describeReward({ currency: 'energy', amount: 25 })).toBe('25 de energia');
    expect(describeRemainingTime(26 * 60 * 60 * 1000)).toBe('1 dia');
    expect(describeRemainingTime(3 * 60 * 60 * 1000)).toBe('3 horas');
    expect(describeRemainingTime(30_000)).toBe('1 minuto');
  });

  it('faz contas de 6 a 9 e aceita só a resposta certa', () => {
    const question = createAdultQuestion(() => 0.99);

    expect(question).toEqual({ first: 9, second: 9 });
    expect(createAdultQuestion(ALWAYS_ZERO)).toEqual({ first: 6, second: 6 });
    expect(isAdultAnswerCorrect(question, ' 81 ')).toBeTrue();
    expect(isAdultAnswerCorrect(question, '80')).toBeFalse();
    expect(isAdultAnswerCorrect(question, '81.0')).toBeFalse();
    expect(isAdultAnswerCorrect(question, '')).toBeFalse();
  });
});
