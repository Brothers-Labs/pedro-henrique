import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ObbyAvatar } from '../../components/obby-avatar/obby-avatar';
import { CHAT_BUBBLE_MS, CHAT_MAX_LENGTH } from '../../rules/chat';
import { ObbyStore } from '../../services/obby-store.service';

/** "Responder": as instruções do Pedro para falar no chat do obby. */
@Component({
  selector: 'app-obby-chat-help-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ObbyAvatar],
  templateUrl: './obby-chat-help-page.html',
  styleUrl: './obby-chat-help-page.scss',
})
export class ObbyChatHelpPage {
  protected readonly character = inject(ObbyStore).selectedCharacter;
  protected readonly bubbleSeconds = CHAT_BUBBLE_MS / 1000;
  protected readonly maxLength = CHAT_MAX_LENGTH;
}
