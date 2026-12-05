import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { MAX_ENERGY } from '../../rules/energy';
import { formatNumber } from '../../rules/format';
import { HarborStore } from '../../services/harbor-store.service';

/** De quanto em quanto tempo a energia e os relógios da tela são atualizados. */
const TICK_MS = 1000;

interface HarborTab {
  readonly path: string;
  readonly label: string;
  readonly emoji: string;
}

const TABS: readonly HarborTab[] = [
  { path: '/jogos/pedro-harbor', label: 'Porto', emoji: '⚓' },
  { path: '/jogos/pedro-harbor/construir', label: 'Construir', emoji: '🔨' },
  { path: '/jogos/pedro-harbor/eventos', label: 'Eventos', emoji: '⛵' },
  { path: '/jogos/pedro-harbor/perfil', label: 'Perfil', emoji: '🧒' },
  { path: '/jogos/pedro-harbor/loja', label: 'Loja', emoji: '🛍️' },
];

/**
 * A moldura do Pedro Harbor: recursos, nível, abas e o aviso do último toque.
 *
 * É ela que faz o relógio andar. A energia volta com o tempo mesmo com o jogo
 * parado, e a conta é feita a cada segundo enquanto alguma tela do porto está
 * aberta.
 */
@Component({
  selector: 'app-harbor-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './harbor-shell.html',
  styleUrl: './harbor-shell.scss',
})
export class HarborShell {
  private readonly store = inject(HarborStore);

  protected readonly tabs = TABS;
  protected readonly maxEnergy = MAX_ENERGY;
  protected readonly formatNumber = formatNumber;
  protected readonly wallet = computed(() => this.store.state().wallet);
  protected readonly level = this.store.level;
  protected readonly message = this.store.message;
  protected readonly profile = computed(() => this.store.state().profile);

  /** "1:32" até o próximo ponto de energia; vazio com a energia cheia. */
  protected readonly energyCountdown = computed(() => {
    const remaining = this.store.nextEnergyInMs();

    if (remaining === null) {
      return '';
    }

    const totalSeconds = Math.ceil(remaining / 1000);
    const seconds = String(totalSeconds % 60).padStart(2, '0');

    return `${Math.floor(totalSeconds / 60)}:${seconds}`;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      this.store.tick();
      const timer = setInterval(() => this.store.tick(), TICK_MS);
      destroyRef.onDestroy(() => clearInterval(timer));
    });

    destroyRef.onDestroy(() => this.store.clearMessage());
  }

  protected dismissMessage(): void {
    this.store.clearMessage();
  }
}
