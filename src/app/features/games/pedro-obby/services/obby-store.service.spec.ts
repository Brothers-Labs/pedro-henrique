import { TestBed } from '@angular/core/testing';

import { GameProgressService } from '../../../../core/services/game-progress.service';
import { FINISH_REWARD } from '../data/obby-course.data';
import { DEFAULT_LOOK } from '../data/obby-wardrobe.data';
import type { ObbyState } from '../models/obby.model';
import { OBBY_ID_FACTORY, ObbyStore } from './obby-store.service';

const STORAGE_KEY = 'pedro-henrique:pedro-obby:save:v1';

describe('Pedro Obby — ObbyStore', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    TestBed.configureTestingModule({
      providers: [{ provide: OBBY_ID_FACTORY, useValue: () => 'personagem-teste' }],
    });
  });

  afterEach(() => localStorage.removeItem(STORAGE_KEY));

  function savedState(): ObbyState {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as ObbyState;
  }

  it('cria o personagem, escolhe ele e guarda no aparelho', () => {
    const store = TestBed.inject(ObbyStore);

    expect(store.createCharacter('Lia', DEFAULT_LOOK)).toBeTrue();
    expect(store.selectedCharacter().name).toBe('Lia');
    expect(savedState().selectedCharacterId).toBe('personagem-teste');
    expect(store.message()).toEqual({ tone: 'success', text: jasmine.stringContaining('Personagem salvo') });
  });

  it('explica por que não deu certo', () => {
    const store = TestBed.inject(ObbyStore);

    expect(store.createCharacter('   ', DEFAULT_LOOK)).toBeFalse();
    expect(store.message()?.tone).toBe('warning');
    expect(store.buyItem('hat-crown')).toBeFalse();
    expect(store.message()?.text).toContain('Faltam Pedrocoins');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('guarda as moedas na hora e compra na loja', () => {
    const store = TestBed.inject(ObbyStore);

    store.earnCoins(25);

    expect(savedState().coins).toBe(25);
    expect(store.buyItem('skin-green')).toBeTrue();
    expect(store.coins()).toBe(0);
    expect(store.owns('skin-green')).toBeTrue();
  });

  it('paga a chegada e conta um desafio na jornada do site', () => {
    const registerChallenge = spyOn(TestBed.inject(GameProgressService), 'registerChallenge').and.callThrough();
    const store = TestBed.inject(ObbyStore);

    store.finishCourse(42_000);

    expect(store.coins()).toBe(FINISH_REWARD);
    expect(store.state().bestTimeMs).toBe(42_000);
    expect(registerChallenge).toHaveBeenCalledOnceWith('pedro-obby', true);
  });

  it('lê o que estava guardado ao abrir de novo', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...TestBed.inject(ObbyStore).state(), coins: 7 }));
    TestBed.resetTestingModule();

    expect(TestBed.inject(ObbyStore).coins()).toBe(7);
  });
});
