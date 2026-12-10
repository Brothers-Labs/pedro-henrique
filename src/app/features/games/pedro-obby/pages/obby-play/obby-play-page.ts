import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  NgZone,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { GameLoop } from '../../../pedro-maker/engine/game-loop';
import type { MakerSoundCue } from '../../../pedro-maker/models/session.model';
import { MakerAudioService } from '../../../pedro-maker/services/maker-audio.service';
import { PedrereTouchControls } from '../../../pedro-pedrere/components/pedrere-touch-controls/pedrere-touch-controls';
import { type ControlState, createControlState, releaseAll } from '../../../pedro-pedrere/models/controls.model';
import { FINISH_REWARD, OBBY_COURSE } from '../../data/obby-course.data';
import { computeView, headAnchor, paintObby } from '../../engine/obby-painter';
import { avatarParts } from '../../rules/avatar-parts';
import {
  activeBubble,
  appendChatMessage,
  CHAT_MAX_LENGTH,
  type ChatMessage,
  initialDraft,
  opensChat,
  sanitizeChatText,
} from '../../rules/chat';
import { formatRunTime } from '../../rules/format';
import { currentStageIndex, RUN_PHYSICS, type RunEvent, type RunState, startRun, stepRun } from '../../rules/obby-run';
import { ObbyStore } from '../../services/obby-store.service';

type PlayPhase = 'jogando' | 'pausado' | 'chegou' | 'erro';

interface PlayHud {
  readonly coins: number;
  readonly stage: number;
  readonly time: string;
}

/** Som de cada acontecimento, com os efeitos que o Pedro Maker já sabe tocar. */
const EVENT_SOUNDS: Readonly<Record<RunEvent, MakerSoundCue>> = {
  jump: 'jump',
  bounce: 'spring',
  coin: 'coin',
  lava: 'damage',
  fall: 'damage',
  checkpoint: 'checkpoint',
  finish: 'victory',
};

/** O aviso rápido que aparece no meio da tela depois de alguns acontecimentos. */
const EVENT_FLASHES: Readonly<Partial<Record<RunEvent, string>>> = {
  lava: 'Lava! Volta para a bandeira.',
  fall: 'Caiu! Volta para a bandeira.',
  checkpoint: 'Bandeira! Agora você volta para cá.',
};

const FLASH_SECONDS = 1.4;

/**
 * Teclas que mexem o boneco. As letras ficam livres para o chat, como o Pedro
 * pediu, por isso o boneco anda só com as setas e pula com o espaço.
 */
const MOVE_KEYS: Readonly<Record<string, keyof ControlState>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  Space: 'jump',
};

/**
 * "Testar": o obby em tela cheia com o personagem escolhido.
 *
 * O laço do jogo roda fora do Angular; a tela só recebe o painel quando algum
 * número muda, e o crachá com o nome segue o boneco escrevendo direto no
 * estilo do elemento, sem passar pela detecção de mudanças a cada quadro.
 */
@Component({
  selector: 'app-obby-play-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, PedrereTouchControls],
  templateUrl: './obby-play-page.html',
  styleUrl: './obby-play-page.scss',
  host: {
    '(document:keydown)': 'onKeyDown($event)',
    '(document:keyup)': 'onKeyUp($event)',
    '(document:visibilitychange)': 'onVisibilityChange()',
    '(window:blur)': 'pause()',
  },
})
export class ObbyPlayPage {
  private readonly store = inject(ObbyStore);
  private readonly zone = inject(NgZone);
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly audio = inject(MakerAudioService);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly tag = viewChild.required<ElementRef<HTMLElement>>('tag');
  private readonly chatInput = viewChild<ElementRef<HTMLInputElement>>('chatInput');
  private readonly loop = new GameLoop((steps) => this.onFrame(steps), RUN_PHYSICS.stepSeconds * 1000);
  private readonly course = OBBY_COURSE;
  private run: RunState = startRun(OBBY_COURSE);
  private context: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private flashUntil = 0;
  private nextMessageId = 1;
  private hudSignature = '';

  protected readonly character = this.store.selectedCharacter();
  protected readonly avatar = avatarParts(this.character.look);
  protected readonly controls = createControlState();
  protected readonly isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  protected readonly stageCount = OBBY_COURSE.stages.length;
  protected readonly finishReward = FINISH_REWARD;
  protected readonly chatMaxLength = CHAT_MAX_LENGTH;

  protected readonly phase = signal<PlayPhase>('jogando');
  protected readonly hud = signal<PlayHud>({ coins: 0, stage: 1, time: '0:00' });
  protected readonly flash = signal<string | null>(null);
  protected readonly isChatOpen = signal(false);
  protected readonly chatDraft = signal('');
  protected readonly chatLog = signal<readonly ChatMessage[]>([]);
  protected readonly bubble = signal<ChatMessage | null>(null);
  protected readonly finishTime = signal('');

  constructor() {
    afterNextRender(() => this.start());

    inject(DestroyRef).onDestroy(() => {
      this.loop.stop();
      this.resizeObserver?.disconnect();
    });
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (this.isChatOpen() || isTypingTarget(event.target)) {
      return;
    }

    if (event.code === 'Escape') {
      this.togglePause();

      return;
    }

    if (this.phase() !== 'jogando') {
      return;
    }

    const control = MOVE_KEYS[event.code];

    if (control) {
      // Setas e espaço rolariam a página por baixo do jogo.
      event.preventDefault();
      this.controls[control] = true;

      return;
    }

    if (opensChat(event)) {
      event.preventDefault();
      this.openChat(initialDraft(event));
    }
  }

  protected onKeyUp(event: KeyboardEvent): void {
    const control = MOVE_KEYS[event.code];

    if (control) {
      this.controls[control] = false;
    }
  }

  protected onVisibilityChange(): void {
    if (document.hidden) {
      this.pause();
    }
  }

  /** "Clique no jogo": o canvas recebe o foco, e o teclado passa a mexer o boneco. */
  protected focusGame(): void {
    this.canvas().nativeElement.focus();
  }

  protected openChat(draft = ''): void {
    if (this.phase() !== 'jogando') {
      return;
    }

    releaseAll(this.controls);
    this.chatDraft.set(draft);
    this.isChatOpen.set(true);

    afterNextRender(
      () => {
        const input = this.chatInput()?.nativeElement;

        input?.focus();
        input?.setSelectionRange(input.value.length, input.value.length);
      },
      { injector: this.injector },
    );
  }

  protected updateDraft(event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.chatDraft.set(event.target.value);
    }
  }

  protected sendChat(event: Event): void {
    event.preventDefault();

    const text = sanitizeChatText(this.chatDraft());

    if (text) {
      const message: ChatMessage = { id: this.nextMessageId++, author: this.character.name, text, sentAt: Date.now() };

      this.chatLog.update((log) => appendChatMessage(log, message));
      this.bubble.set(message);
    }

    this.closeChat();
  }

  protected closeChat(): void {
    this.isChatOpen.set(false);
    this.chatDraft.set('');
    this.focusGame();
  }

  protected pause(): void {
    if (this.phase() !== 'jogando') {
      return;
    }

    this.loop.stop();
    releaseAll(this.controls);
    this.phase.set('pausado');
  }

  protected resume(): void {
    if (this.phase() !== 'pausado') {
      return;
    }

    this.phase.set('jogando');
    this.zone.runOutsideAngular(() => this.loop.start());
    this.focusGame();
  }

  protected playAgain(): void {
    this.run = startRun(this.course);
    this.flashUntil = 0;
    this.flash.set(null);
    this.publishHud();
    this.phase.set('jogando');
    this.zone.runOutsideAngular(() => this.loop.start());
    this.focusGame();
  }

  protected exit(): void {
    this.loop.stop();
    void this.router.navigate(['/jogos/pedro-obby']);
  }

  private togglePause(): void {
    if (this.phase() === 'pausado') {
      this.resume();
    } else {
      this.pause();
    }
  }

  private start(): void {
    const canvas = this.canvas().nativeElement;
    const context = canvas.getContext('2d');

    if (!context) {
      this.phase.set('erro');

      return;
    }

    this.context = context;
    this.resizeObserver = new ResizeObserver(() => this.fitCanvas());
    this.resizeObserver.observe(canvas);
    this.fitCanvas();
    this.focusGame();
    this.zone.runOutsideAngular(() => this.loop.start());
  }

  private onFrame(steps: number): void {
    for (let step = 0; step < steps; step += 1) {
      const { run, events } = stepRun(this.run, this.controls, this.course);

      this.run = run;
      events.forEach((event) => this.handleEvent(event));
    }

    this.paint();
    this.refreshBubble();
    this.publishHud();
  }

  private handleEvent(event: RunEvent): void {
    this.audio.play(EVENT_SOUNDS[event]);

    const flash = EVENT_FLASHES[event];

    if (flash) {
      this.flashUntil = this.run.timeSeconds + FLASH_SECONDS;
      this.zone.run(() => this.flash.set(flash));
    }

    if (event === 'coin') {
      this.zone.run(() => this.store.earnCoins(1));
    } else if (event === 'finish') {
      this.finish();
    }
  }

  private finish(): void {
    const timeMs = (this.run.finishedAt ?? this.run.timeSeconds) * 1000;

    this.loop.stop();
    releaseAll(this.controls);
    this.zone.run(() => {
      this.store.finishCourse(timeMs);
      this.finishTime.set(formatRunTime(timeMs));
      this.isChatOpen.set(false);
      this.phase.set('chegou');
    });
  }

  private paint(): void {
    const context = this.context;

    if (!context) {
      return;
    }

    const canvas = context.canvas;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const ratio = width > 0 ? canvas.width / width : 1;
    const view = computeView(this.run, width, height);

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    paintObby(context, { run: this.run, course: this.course, avatar: this.avatar, view, width, height });

    const anchor = headAnchor(this.run, view);
    this.tag().nativeElement.style.transform = `translate(${anchor.x}px, ${anchor.y}px) translate(-50%, -100%)`;
  }

  /** O balão some sozinho depois de alguns segundos. */
  private refreshBubble(): void {
    const current = this.bubble();

    if (current && activeBubble(this.chatLog(), Date.now()) === null) {
      this.zone.run(() => this.bubble.set(null));
    }
  }

  /** O painel só muda quando algum número muda, e não sessenta vezes por segundo. */
  private publishHud(): void {
    const hud: PlayHud = {
      coins: this.run.collectedCoinIds.length,
      stage: currentStageIndex(this.run, this.course) + 1,
      time: formatRunTime(this.run.timeSeconds * 1000),
    };
    const isFlashOver = this.flash() !== null && this.run.timeSeconds >= this.flashUntil;
    const signature = `${hud.coins}|${hud.stage}|${hud.time}|${isFlashOver}`;

    if (signature === this.hudSignature) {
      return;
    }

    this.hudSignature = signature;
    this.zone.run(() => {
      this.hud.set(hud);

      if (isFlashOver) {
        this.flash.set(null);
      }
    });
  }

  private fitCanvas(): void {
    const canvas = this.canvas().nativeElement;
    const ratio = Math.min(2, window.devicePixelRatio || 1);

    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));

    if (!this.loop.isRunning) {
      this.paint();
    }
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}
