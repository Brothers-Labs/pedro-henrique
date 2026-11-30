import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { type AdultQuestion, createAdultQuestion, isAdultAnswerCorrect } from '../../rules/adult-question';
import { HARBOR_RANDOM } from '../../services/harbor-environment';

/**
 * Portão do adulto antes de qualquer pagamento em reais.
 *
 * Uma conta de multiplicar que a criança pequena ainda não sabe: errar troca
 * a conta, e só a resposta certa abre o Pix. Abre sozinho ao aparecer na tela
 * — quem o usa decide quando mostrá-lo com um `@if`.
 */
@Component({
  selector: 'app-harbor-adult-gate',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './harbor-adult-gate.html',
  styleUrl: './harbor-adult-gate.scss',
})
export class HarborAdultGate {
  readonly passed = output<void>();
  readonly cancelled = output<void>();

  private readonly random = inject(HARBOR_RANDOM);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly question = signal<AdultQuestion>(createAdultQuestion(this.random));
  protected readonly answer = signal('');
  protected readonly isWrong = signal(false);

  constructor() {
    afterNextRender(() => this.dialog().nativeElement.showModal());
  }

  protected updateAnswer(event: Event): void {
    this.answer.set((event.target as HTMLInputElement).value);
  }

  protected check(event: SubmitEvent): void {
    event.preventDefault();

    if (isAdultAnswerCorrect(this.question(), this.answer())) {
      this.passed.emit();
      return;
    }

    this.isWrong.set(true);
    this.answer.set('');
    this.question.set(createAdultQuestion(this.random));
  }
}
