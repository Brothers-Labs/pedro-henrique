import { computed, inject, Injectable, InjectionToken, signal } from '@angular/core';

import { GameProgressService } from '../../../../core/services/game-progress.service';
import { FINISH_REWARD } from '../data/obby-course.data';
import type { AvatarLook, ObbyFailure, ObbyResult, ObbyState } from '../models/obby.model';
import { createCharacter, deleteCharacter, selectCharacter, selectedCharacter } from '../rules/characters';
import { parseObbyState } from '../rules/obby-state';
import { earnCoins, finishCourse } from '../rules/rewards';
import { buyItem } from '../rules/shop';
import { ownsItem } from '../rules/wardrobe';

const STORAGE_KEY = 'pedro-henrique:pedro-obby:save:v1';

/** Gera o id de cada personagem novo. Os testes trocam por um previsível. */
export const OBBY_ID_FACTORY = new InjectionToken<() => string>('OBBY_ID_FACTORY', {
  providedIn: 'root',
  factory: () => () => `personagem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
});

export interface ObbyMessage {
  readonly tone: 'success' | 'warning';
  readonly text: string;
}

const FAILURE_MESSAGES: Readonly<Record<ObbyFailure, string>> = {
  'invalid-name': 'Escreva um nome com letras ou números, de até 16 letras.',
  'too-many-characters': 'Você já tem 12 personagens. Apague um para criar outro.',
  'item-locked': 'Esse item ainda não é seu. Compre na loja com Pedrocoins.',
  'unknown-item': 'Esse item não existe na loja.',
  'already-owned': 'Você já tem esse item.',
  'not-enough-coins': 'Faltam Pedrocoins. Pegue as moedas do obby e chegue ao fim para ganhar mais.',
  'last-character': 'Você precisa de pelo menos um personagem para testar o obby.',
  'unknown-character': 'Esse personagem não existe mais.',
};

/**
 * O Pedro Obby guardado no aparelho: personagens, Pedrocoins e compras.
 *
 * As regras são funções puras em `rules/`; aqui elas ganham o `localStorage`
 * e a mensagem que a criança vê depois de cada toque.
 */
@Injectable({ providedIn: 'root' })
export class ObbyStore {
  private readonly siteProgress = inject(GameProgressService);
  private readonly createId = inject(OBBY_ID_FACTORY);

  private readonly stateSignal = signal<ObbyState>(parseObbyState(readStorage()));
  private readonly messageSignal = signal<ObbyMessage | null>(null);

  readonly state = this.stateSignal.asReadonly();
  readonly message = this.messageSignal.asReadonly();
  readonly coins = computed(() => this.stateSignal().coins);
  readonly characters = computed(() => this.stateSignal().characters);
  readonly selectedCharacter = computed(() => selectedCharacter(this.stateSignal()));

  owns(itemId: string): boolean {
    return ownsItem(this.stateSignal(), itemId);
  }

  createCharacter(name: string, look: AvatarLook): boolean {
    return this.run((state) => createCharacter(state, name, look, this.createId()), 'Personagem salvo! Ele já está pronto para o obby.');
  }

  selectCharacter(id: string): boolean {
    return this.run((state) => selectCharacter(state, id), 'Personagem escolhido!');
  }

  deleteCharacter(id: string): boolean {
    return this.run((state) => deleteCharacter(state, id), 'Personagem apagado.');
  }

  buyItem(itemId: string): boolean {
    return this.run((state) => buyItem(state, itemId), 'Compra feita! O item já está no Criar personagem.');
  }

  /** Cada moeda pega no obby entra na hora: sair no meio não perde o que foi pego. */
  earnCoins(amount: number): void {
    this.commit(earnCoins(this.stateSignal(), amount));
  }

  /** Chegada: prêmio, melhor tempo e um desafio vencido na jornada do site. */
  finishCourse(timeMs: number): void {
    this.commit(finishCourse(this.stateSignal(), timeMs));
    this.siteProgress.registerChallenge('pedro-obby', true);
    this.messageSignal.set({ tone: 'success', text: `Você chegou ao fim do obby! +${FINISH_REWARD} Pedrocoins.` });
  }

  clearMessage(): void {
    this.messageSignal.set(null);
  }

  private run(action: (state: ObbyState) => ObbyResult, successText: string): boolean {
    const result = action(this.stateSignal());

    if (!result.ok) {
      this.messageSignal.set({ tone: 'warning', text: FAILURE_MESSAGES[result.reason] });

      return false;
    }

    this.commit(result.state);
    this.messageSignal.set({ tone: 'success', text: successText });

    return true;
  }

  private commit(state: ObbyState): void {
    if (state === this.stateSignal()) {
      return;
    }

    this.stateSignal.set(state);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Navegador em modo privado ou sem espaço: o obby vale só para esta visita.
    }
  }
}

function readStorage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
