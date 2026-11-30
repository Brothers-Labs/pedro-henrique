import { TestBed } from '@angular/core/testing';

import type { AuthSession } from '../../../../core/models/auth.model';
import { ApiClient, type ApiRequest } from '../../../../core/services/api-client.service';
import { AuthService } from '../../../../core/services/auth.service';
import { clearStoredSession } from '../../../../core/services/auth-session.storage';
import { GameProgressService } from '../../../../core/services/game-progress.service';
import type { HarborState } from '../models/harbor.model';
import { GEM_PACKS } from '../data/harbor-shop.data';
import { GemPackPurchases, parseConfirmedGemPurchases } from './gem-pack-purchases.service';
import { HARBOR_CLOCK, HARBOR_RANDOM } from './harbor-environment';
import { HarborStore } from './harbor-store.service';

const STORAGE_KEY = 'pedro-henrique:pedro-harbor:save:v1';
const NOW = new Date(2026, 10, 30, 10, 0).getTime();

const SIGNED_IN: AuthSession = {
  accessToken: 'token-do-adulto',
  expiresAt: null,
  user: { id: 'adulto', name: 'Adulto', email: 'adulto@exemplo.com' },
};

describe('Pedro Harbor — serviços', () => {
  let request: jasmine.Spy<(options: ApiRequest) => Promise<unknown>>;

  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    clearStoredSession();
    request = jasmine.createSpy('request').and.resolveTo({ purchases: [] });

    TestBed.configureTestingModule({
      providers: [
        { provide: HARBOR_CLOCK, useValue: () => NOW },
        // Sempre o ingrediente de nível 1, e sempre o último prato e cliente da lista.
        { provide: HARBOR_RANDOM, useValue: () => 0.99 },
        { provide: ApiClient, useValue: { isConfigured: true, request } },
      ],
    });
  });

  afterEach(() => localStorage.removeItem(STORAGE_KEY));

  function savedState(): HarborState {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as HarborState;
  }

  describe('HarborStore', () => {
    it('usa o gerador e guarda o porto no aparelho', () => {
      const store = TestBed.inject(HarborStore);

      expect(store.useGenerator('fish')).toBeTrue();
      expect(store.state().board).toContain({ chainId: 'fish', level: 1 });
      expect(savedState().wallet.energy).toBe(99);
    });

    it('explica por que a ação não aconteceu', () => {
      const store = TestBed.inject(HarborStore);

      expect(store.useGenerator('orchard')).toBeFalse();
      expect(store.message()).toEqual({ tone: 'warning', text: jasmine.stringContaining('trancado') });
    });

    it('coleta prêmios com a mensagem no singular ou plural certo', () => {
      const store = TestBed.inject(HarborStore);
      const coinIndex = store.state().board.findIndex((cell) => cell?.chainId === 'coins');

      expect(store.collect(coinIndex)).toBeTrue();
      expect(store.message()?.text).toBe('+5 moedas!');
    });

    it('entrega o pedido, conta desafio no site e comemora o nível novo', () => {
      const progress = TestBed.inject(GameProgressService);
      const registerChallenge = spyOn(progress, 'registerChallenge').and.callThrough();
      const store = TestBed.inject(HarborStore);
      const [order] = store.state().orders;

      // Coloca no tabuleiro um pedido simples, com o item certo e XP quase no nível 2.
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...store.state(),
          xp: 19,
          orders: [{ ...order, recipeId: 'espetinho' }],
          board: store.state().board.map((cell, index) => (index === 0 ? { chainId: 'fish', level: 2 } : cell)),
        }),
      );
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: HARBOR_CLOCK, useValue: () => NOW },
          { provide: HARBOR_RANDOM, useValue: () => 0.99 },
          { provide: GameProgressService, useValue: progress },
        ],
      });
      const reloaded = TestBed.inject(HarborStore);

      expect(reloaded.deliver(order.id)).toBeTrue();
      expect(registerChallenge).toHaveBeenCalledOnceWith('pedro-harbor', true);
      expect(reloaded.level().level).toBe(2);
      expect(reloaded.message()?.text).toContain('Você chegou ao nível 2!');
      expect(reloaded.message()?.text).toContain('Celeiro');
    });

    it('troca nome e rosto e recusa nome vazio', () => {
      const store = TestBed.inject(HarborStore);

      expect(store.rename('  Pedro   Henrique  ')).toBeTrue();
      expect(store.rename('   ')).toBeFalse();
      store.chooseAvatar('🐳');
      store.chooseAvatar('💣');

      expect(savedState().profile).toEqual({ name: 'Pedro Henrique', avatar: '🐳' });
    });
  });

  describe('GemPackPurchases', () => {
    it('monta o pedido do Pix com o preço da tabela e exige a conta do adulto', () => {
      const order = TestBed.inject(GemPackPurchases).order(GEM_PACKS[1]);

      expect(order.product).toEqual({ type: 'gem-pack', id: 'harbor-gems-100' });
      expect(order.amountInCents).toBe(499);
      expect(order.requiresAccount).toBeTrue();
    });

    it('não busca compras sem conta conectada', async () => {
      await TestBed.inject(GemPackPurchases).sync();

      expect(request).not.toHaveBeenCalled();
    });

    it('credita as joias conferidas no servidor uma vez só', async () => {
      spyOn(TestBed.inject(AuthService), 'session').and.returnValue(SIGNED_IN);
      request.and.resolveTo({ purchases: [{ id: 'compra-1', productId: 'harbor-gems-50' }] });
      const purchases = TestBed.inject(GemPackPurchases);
      const store = TestBed.inject(HarborStore);

      await purchases.sync();
      await purchases.sync();

      expect(request).toHaveBeenCalledWith({ method: 'GET', path: '/payments/gem-packs', accessToken: 'token-do-adulto' });
      expect(store.state().wallet.gems).toBe(10 + 50);
      expect(store.message()?.text).toBe('Chegaram 50 joias da sua compra!');
    });

    it('mantém as joias e avisa no console quando o servidor falha', async () => {
      spyOn(TestBed.inject(AuthService), 'session').and.returnValue(SIGNED_IN);
      const warn = spyOn(console, 'warn');
      request.and.rejectWith(new Error('fora do ar'));

      await TestBed.inject(GemPackPurchases).sync();

      expect(TestBed.inject(HarborStore).state().wallet.gems).toBe(10);
      expect(warn).toHaveBeenCalled();
    });

    it('lê só compras com id e pacote em texto', () => {
      expect(
        parseConfirmedGemPurchases({
          purchases: [{ id: 'a', productId: 'harbor-gems-50' }, { id: '', productId: 'x' }, 'lixo', { id: 'b' }],
        }),
      ).toEqual([{ id: 'a', productId: 'harbor-gems-50' }]);
      expect(() => parseConfirmedGemPurchases({})).toThrowError(/purchases/);
    });
  });
});
