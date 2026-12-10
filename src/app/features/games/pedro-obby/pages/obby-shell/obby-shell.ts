import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ObbyAvatar } from '../../components/obby-avatar/obby-avatar';
import { ObbyStore } from '../../services/obby-store.service';

interface ObbyTab {
  readonly path: string;
  readonly label: string;
  readonly emoji: string;
}

/** As partes que o Pedro pediu, na ordem do pedido. "Testar" abre o obby em tela cheia. */
const TABS: readonly ObbyTab[] = [
  { path: '/jogos/pedro-obby', label: 'Obby', emoji: '🧱' },
  { path: '/jogos/pedro-obby/criar', label: 'Criar personagem', emoji: '🧑‍🎨' },
  { path: '/jogos/pedro-obby/testar', label: 'Testar', emoji: '▶️' },
  { path: '/jogos/pedro-obby/responder', label: 'Responder', emoji: '💬' },
  { path: '/jogos/pedro-obby/personagens', label: 'Personagens', emoji: '👥' },
  { path: '/jogos/pedro-obby/loja', label: 'Loja', emoji: '🛍️' },
];

/** A moldura do Pedro Obby: personagem escolhido, Pedrocoins, abas e o aviso do último toque. */
@Component({
  selector: 'app-obby-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ObbyAvatar],
  templateUrl: './obby-shell.html',
  styleUrl: './obby-shell.scss',
})
export class ObbyShell {
  private readonly store = inject(ObbyStore);

  protected readonly tabs = TABS;
  protected readonly coins = this.store.coins;
  protected readonly character = this.store.selectedCharacter;
  protected readonly message = this.store.message;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.store.clearMessage());
  }

  protected dismissMessage(): void {
    this.store.clearMessage();
  }
}
