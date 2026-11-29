import { ChangeDetectionStrategy, Component, computed, model } from '@angular/core';

import { DRAWING_COLORS, DRAWING_STAMPS } from '../../../../core/data/drawing.data';
import { FILLABLE_TOOLS, PAINT_SIZES, PAINT_TOOLS } from '../../data/paint.data';
import type { PaintTool } from '../../models/paint.model';

/**
 * Caixa de ferramentas do Pedro Paint.
 *
 * Só escolhe: ferramenta, cor, espessura, figura cheia, espelho e carimbo.
 * Não sabe nada de canvas — o estúdio lê as escolhas pelos `model()` e decide
 * o que pintar com elas.
 */
@Component({
  selector: 'app-paint-toolbox',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './paint-toolbox.html',
  styleUrl: './paint-toolbox.scss',
})
export class PaintToolbox {
  readonly tool = model.required<PaintTool>();
  readonly color = model.required<string>();
  readonly size = model.required<number>();
  readonly isFilled = model.required<boolean>();
  readonly isMirrored = model.required<boolean>();
  readonly stamp = model.required<string>();

  protected readonly tools = PAINT_TOOLS;
  protected readonly colors = DRAWING_COLORS;
  protected readonly sizes = PAINT_SIZES;
  protected readonly stamps = DRAWING_STAMPS;

  protected readonly activeHint = computed(
    () => PAINT_TOOLS.find((option) => option.id === this.tool())?.hint ?? '',
  );
  protected readonly isFillable = computed(() => FILLABLE_TOOLS.has(this.tool()));
  protected readonly isStamping = computed(() => this.tool() === 'carimbo');

  /** A cor escolhida fora da paleta aparece no botão de "outra cor". */
  protected readonly isCustomColor = computed(
    () => !DRAWING_COLORS.some((option) => option.value === this.color()),
  );

  protected selectColor(value: string): void {
    this.color.set(value);

    // Escolher cor com a borracha na mão quer dizer "quero pintar de novo".
    if (this.tool() === 'borracha') {
      this.tool.set('pincel');
    }
  }

  protected selectCustomColor(input: HTMLInputElement): void {
    this.selectColor(input.value);
  }

  protected toggleMirror(): void {
    this.isMirrored.update((isMirrored) => !isMirrored);
  }
}
