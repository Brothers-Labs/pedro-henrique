import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { DrawingLibraryService } from '../../core/services/drawing-library.service';
import { pickRandom } from '../../core/utils/shuffle';
import { PageIntro } from '../../shared/components/page-intro/page-intro';
import { type PaintingToKeep, PaintStudio } from './components/paint-studio/paint-studio';
import { PAINT_FALLBACK_TITLES, PAINT_HEIGHT, PAINT_WIDTH } from './data/paint.data';

/** Resultado do último "Guardar quadro", mostrado embaixo do estúdio. */
type KeepResult =
  | { readonly status: 'idle' }
  | { readonly status: 'saved'; readonly title: string }
  | { readonly status: 'error' };

/**
 * Página do Pedro Paint.
 *
 * O estúdio entrega o PNG pronto e a página guarda na mesma pasta da
 * prancheta: o quadro pintado aqui aparece junto dos desenhos em
 * "Meus desenhos", sem uma segunda estante para cuidar.
 */
@Component({
  selector: 'app-pedro-paint-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageIntro, PaintStudio, RouterLink],
  templateUrl: './pedro-paint-page.html',
  styleUrl: './pedro-paint-page.scss',
})
export class PedroPaintPage {
  private readonly library = inject(DrawingLibraryService);

  protected readonly keepResult = signal<KeepResult>({ status: 'idle' });

  protected async keep({ blob, title }: PaintingToKeep): Promise<void> {
    const name = title.trim() || pickRandom(PAINT_FALLBACK_TITLES) || 'Meu quadro';

    try {
      await this.library.save(name, blob, PAINT_WIDTH, PAINT_HEIGHT);
      this.keepResult.set({ status: 'saved', title: name });
    } catch (error) {
      console.error('Pedro Paint: falha ao guardar o quadro no IndexedDB.', error);
      this.keepResult.set({ status: 'error' });
    }
  }
}
