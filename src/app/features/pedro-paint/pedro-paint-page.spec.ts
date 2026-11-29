import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import type { DrawingCardData } from '../../core/models/drawing.model';
import { DrawingLibraryService, type DrawingLibraryStatus } from '../../core/services/drawing-library.service';
import { PaintStudio } from './components/paint-studio/paint-studio';
import { PAINT_FALLBACK_TITLES, PAINT_HEIGHT, PAINT_WIDTH } from './data/paint.data';
import { PAINT_DRAFT_STORAGE_KEY } from './engine/paint-draft';
import { PedroPaintPage } from './pedro-paint-page';

describe('PedroPaintPage', () => {
  let fixture: ComponentFixture<PedroPaintPage>;
  let save: jasmine.Spy;
  let load: jasmine.Spy;
  let drawings: ReturnType<typeof signal<readonly DrawingCardData[]>>;
  let status: ReturnType<typeof signal<DrawingLibraryStatus>>;

  const text = (): string => (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';

  async function keep(title: string): Promise<void> {
    const studio = fixture.debugElement.query(By.directive(PaintStudio)).componentInstance as PaintStudio;

    studio.saved.emit({ blob: new Blob(['png'], { type: 'image/png' }), title });
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.removeItem(PAINT_DRAFT_STORAGE_KEY);
    save = jasmine.createSpy('save').and.resolveTo(undefined);
    load = jasmine.createSpy('load').and.resolveTo(undefined);
    drawings = signal<readonly DrawingCardData[]>([]);
    status = signal<DrawingLibraryStatus>('ready');

    const library = {
      save,
      load,
      drawings,
      status,
      errorMessage: signal<string | null>(null),
      totalCount: () => drawings().length,
      isEmpty: () => status() === 'ready' && drawings().length === 0,
    };

    TestBed.configureTestingModule({
      providers: [{ provide: DrawingLibraryService, useValue: library }],
    });

    fixture = TestBed.createComponent(PedroPaintPage);
    fixture.detectChanges();
  });

  it('guarda o quadro na pasta dos desenhos e leva até ela, na própria página', async () => {
    await keep('  Meu foguete ');

    expect(save).toHaveBeenCalledOnceWith('Meu foguete', jasmine.any(Blob), PAINT_WIDTH, PAINT_HEIGHT);
    expect(text()).toContain('“Meu foguete” foi para a sua pasta.');

    const shelf = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('#minha-pasta');
    const scrollIntoView = spyOn(shelf as HTMLElement, 'scrollIntoView');

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button.paint__link')?.click();

    expect(scrollIntoView).toHaveBeenCalledOnceWith(jasmine.objectContaining({ block: 'start' }));
    expect(document.activeElement).toBe(shelf);
  });

  it('abre a pasta de desenhos do aparelho logo que a página aparece', () => {
    expect(load).toHaveBeenCalledTimes(1);
    expect(text()).toContain('0 desenhos guardados');
    expect(text()).toContain('Nenhum desenho guardado ainda');
  });

  it('mostra os desenhos guardados, os da antiga prancheta junto com os quadros novos', () => {
    drawings.set([
      { id: 'a', title: 'Dinossauro', createdAt: '2026-10-01T10:00:00.000Z', width: 1200, height: 1600, imageUrl: 'blob:a' },
      { id: 'b', title: 'Foguete', createdAt: '2026-11-28T10:00:00.000Z', width: 1280, height: 800, imageUrl: 'blob:b' },
    ]);
    fixture.detectChanges();

    expect(text()).toContain('2 desenhos guardados');
    expect(text()).toContain('Dinossauro');
    expect(text()).toContain('Foguete');
  });

  it('sem nome, sorteia um título bonito', async () => {
    await keep('');

    const [title] = save.calls.mostRecent().args as [string];
    expect(PAINT_FALLBACK_TITLES).toContain(title);
  });

  it('avisa quando o aparelho não consegue guardar', async () => {
    spyOn(console, 'error');
    save.and.rejectWith(new Error('IndexedDB bloqueado'));

    await keep('Quadro');

    expect(text()).toContain('Não deu para guardar o quadro neste aparelho.');
    expect(console.error).toHaveBeenCalled();
  });
});
