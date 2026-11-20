import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';

import { DrawingLibraryService } from '../../core/services/drawing-library.service';
import { PaintStudio } from './components/paint-studio/paint-studio';
import { PAINT_FALLBACK_TITLES, PAINT_HEIGHT, PAINT_WIDTH } from './data/paint.data';
import { PAINT_DRAFT_STORAGE_KEY } from './engine/paint-draft';
import { PedroPaintPage } from './pedro-paint-page';

describe('PedroPaintPage', () => {
  let fixture: ComponentFixture<PedroPaintPage>;
  let save: jasmine.Spy;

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

    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: DrawingLibraryService, useValue: { save } }],
    });

    fixture = TestBed.createComponent(PedroPaintPage);
    fixture.detectChanges();
  });

  it('guarda o quadro na pasta dos desenhos e mostra o caminho até ela', async () => {
    await keep('  Meu foguete ');

    expect(save).toHaveBeenCalledOnceWith('Meu foguete', jasmine.any(Blob), PAINT_WIDTH, PAINT_HEIGHT);
    expect(text()).toContain('“Meu foguete” foi para a sua pasta.');

    const link = (fixture.nativeElement as HTMLElement).querySelector('a.paint__link');
    expect(link?.getAttribute('href')).toBe('/desenhos');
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
