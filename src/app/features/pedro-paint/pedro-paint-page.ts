import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';

import { DrawingLibraryService } from '../../core/services/drawing-library.service';
import { pickRandom } from '../../core/utils/shuffle';
import { EmptyState } from '../../shared/components/empty-state/empty-state';
import { PageIntro } from '../../shared/components/page-intro/page-intro';
import { SectionHeading } from '../../shared/components/section-heading/section-heading';
import { DrawingShelf } from './components/drawing-shelf/drawing-shelf';
import { type PaintingToKeep, PaintStudio } from './components/paint-studio/paint-studio';
import { PAINT_FALLBACK_TITLES, PAINT_HEIGHT, PAINT_WIDTH } from './data/paint.data';

/** Resultado do último "Guardar quadro", mostrado embaixo do estúdio. */
type KeepResult =
  | { readonly status: 'idle' }
  | { readonly status: 'saved'; readonly title: string }
  | { readonly status: 'error' };

/**
 * Página do Pedro Paint: o estúdio em cima e a pasta de desenhos embaixo.
 *
 * O estúdio entrega o PNG pronto e a página guarda na pasta do aparelho. A
 * mesma pasta já guardava os desenhos da antiga prancheta, então eles
 * continuam aparecendo aqui, junto dos quadros novos.
 */
@Component({
  selector: 'app-pedro-paint-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PageIntro, PaintStudio, SectionHeading, EmptyState, DrawingShelf],
  templateUrl: './pedro-paint-page.html',
  styleUrl: './pedro-paint-page.scss',
})
export class PedroPaintPage implements OnInit {
  private readonly library = inject(DrawingLibraryService);
  private readonly shelf = viewChild.required<ElementRef<HTMLElement>>('shelf');

  protected readonly keepResult = signal<KeepResult>({ status: 'idle' });
  protected readonly drawings = this.library.drawings;
  protected readonly status = this.library.status;
  protected readonly errorMessage = this.library.errorMessage;
  protected readonly isEmpty = this.library.isEmpty;

  protected readonly countLabel = computed(() => {
    const total = this.library.totalCount();

    return total === 1 ? '1 desenho guardado' : `${total} desenhos guardados`;
  });

  ngOnInit(): void {
    void this.library.load();
  }

  /**
   * Leva até a pasta, logo abaixo do estúdio. O foco vai junto, para quem usa
   * teclado ou leitor de tela continuar dali; com movimento reduzido, pula
   * direto em vez de deslizar.
   */
  protected showShelf(): void {
    const shelf = this.shelf().nativeElement;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    shelf.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    shelf.focus({ preventScroll: true });
  }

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
