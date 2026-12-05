import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { PAINT_DRAFT_STORAGE_KEY } from '../../engine/paint-draft';
import type { PaintMark } from '../../models/paint.model';
import { type PaintingToKeep, PaintStudio } from './paint-studio';

/** O estúdio com canvas de verdade, tocado como um dedo tocaria. */
describe('PaintStudio', () => {
  let fixture: ComponentFixture<PaintStudio>;

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const canvas = (): HTMLCanvasElement => host().querySelector<HTMLCanvasElement>('.studio__canvas')!;
  const markCount = (): number => Number(host().querySelector('.studio__paper')!.getAttribute('data-mark-count'));

  function button(name: string): HTMLButtonElement {
    const found = [...host().querySelectorAll<HTMLButtonElement>('button')].find((candidate) => {
      const label = (candidate.getAttribute('aria-label') ?? candidate.textContent ?? '').replace(/\s+/g, ' ').trim();

      return label === name || label.endsWith(` ${name}`);
    });

    if (!found) {
      throw new Error(`Botão "${name}" não encontrado.`);
    }

    return found;
  }

  function click(name: string): void {
    button(name).click();
    fixture.detectChanges();
  }

  /** Dispara um evento de ponteiro na posição da folha (0–1 em cada eixo). */
  function pointer(type: string, relativeX: number, relativeY: number, pointerId = 1): void {
    const bounds = canvas().getBoundingClientRect();

    canvas().dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId,
        button: 0,
        clientX: bounds.left + bounds.width * relativeX,
        clientY: bounds.top + bounds.height * relativeY,
      }),
    );
    fixture.detectChanges();
  }

  function drag(from: readonly [number, number], to: readonly [number, number]): void {
    pointer('pointerdown', ...from);
    pointer('pointermove', (from[0] + to[0]) / 2, (from[1] + to[1]) / 2);
    pointer('pointermove', ...to);
    pointer('pointerup', ...to);
  }

  function pixelAt(relativeX: number, relativeY: number): readonly number[] {
    const element = canvas();
    const x = Math.floor(element.width * relativeX);
    const y = Math.floor(element.height * relativeY);

    return [...element.getContext('2d')!.getImageData(x, y, 1, 1).data];
  }

  function createStudio(): void {
    fixture = TestBed.createComponent(PaintStudio);
    fixture.detectChanges();
    // O rascunho entra no `afterNextRender`, depois da primeira passada.
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.removeItem(PAINT_DRAFT_STORAGE_KEY);
    // Evento sintético não tem ponteiro ativo: a captura real lançaria erro.
    spyOn(HTMLElement.prototype, 'setPointerCapture');
    createStudio();
  });

  afterEach(() => localStorage.removeItem(PAINT_DRAFT_STORAGE_KEY));

  it('começa com a folha branca e nada para desfazer', () => {
    expect(markCount()).toBe(0);
    expect(button('Desfazer').disabled).toBeTrue();
    expect(button('Guardar quadro').disabled).toBeTrue();
    expect(pixelAt(0.5, 0.5)).toEqual([255, 255, 255, 255]);
  });

  it('pinta com o pincel e desfaz e refaz o traço', () => {
    drag([0.2, 0.5], [0.8, 0.5]);

    expect(markCount()).toBe(1);
    expect(pixelAt(0.5, 0.5)).not.toEqual([255, 255, 255, 255]);

    click('Desfazer');
    expect(markCount()).toBe(0);
    expect(pixelAt(0.5, 0.5)).toEqual([255, 255, 255, 255]);

    click('Refazer');
    expect(markCount()).toBe(1);
    expect(pixelAt(0.5, 0.5)).not.toEqual([255, 255, 255, 255]);
  });

  it('o espelho repete cada toque do outro lado da folha', () => {
    click('Vermelho');
    click('Espelho desligado');
    click('Carimbo');
    expect(host().querySelector('.studio__mirror-line')).not.toBeNull();

    pointer('pointerdown', 0.25, 0.5);
    pointer('pointerup', 0.25, 0.5);

    expect(markCount()).toBe(2);
  });

  it('o balde pinta a folha inteira de uma vez', () => {
    click('Vermelho');
    click('Balde');

    pointer('pointerdown', 0.5, 0.5);
    pointer('pointerup', 0.5, 0.5);

    expect(markCount()).toBe(1);
    expect(pixelAt(0.1, 0.1)).toEqual([224, 27, 69, 255]);
  });

  it('a figura só entra no quadro quando o dedo solta, e um toque sem arrasto não conta', () => {
    click('Quadrado');
    click('Cheio');

    pointer('pointerdown', 0.3, 0.3);
    pointer('pointermove', 0.6, 0.6);
    expect(markCount()).toBe(0);

    pointer('pointerup', 0.6, 0.6);
    expect(markCount()).toBe(1);
    expect(pixelAt(0.45, 0.45)).not.toEqual([255, 255, 255, 255]);

    pointer('pointerdown', 0.1, 0.1);
    pointer('pointerup', 0.1, 0.1);
    expect(markCount()).toBe(1);
  });

  it('pinta com spray, lápis, arco-íris, borracha, linha e círculo', () => {
    for (const tool of ['Spray', 'Lápis', 'Arco-íris', 'Borracha', 'Linha', 'Círculo']) {
      click(tool);
      drag([0.2, 0.2], [0.7, 0.7]);
    }

    expect(markCount()).toBe(6);
  });

  it('ignora um segundo dedo no meio do traço', () => {
    pointer('pointerdown', 0.2, 0.2, 1);
    pointer('pointerdown', 0.6, 0.6, 2);
    pointer('pointerup', 0.6, 0.6, 2);
    pointer('pointermove', 0.4, 0.4, 1);
    pointer('pointerup', 0.4, 0.4, 1);

    expect(markCount()).toBe(1);
  });

  it('limpar pede confirmação e ainda dá para desfazer', () => {
    drag([0.2, 0.5], [0.8, 0.5]);

    click('Limpar');
    expect(markCount()).toBe(1);
    expect(button('Tem certeza?')).toBeTruthy();

    click('Tem certeza?');
    expect(markCount()).toBe(0);

    click('Desfazer');
    expect(markCount()).toBe(1);
  });

  it('Ctrl+Z desfaz e Ctrl+Y refaz, mas não enquanto escreve o nome', () => {
    drag([0.2, 0.5], [0.8, 0.5]);
    const press = (target: EventTarget, key: string): void => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true }));
      fixture.detectChanges();
    };

    press(host().querySelector('input[type="text"]')!, 'z');
    expect(markCount()).toBe(1);

    press(document, 'z');
    expect(markCount()).toBe(0);

    press(document, 'y');
    expect(markCount()).toBe(1);
  });

  it('entrega o PNG com o nome escrito para quem vai guardar', async () => {
    const kept: PaintingToKeep[] = [];
    fixture.componentInstance.saved.subscribe((painting) => kept.push(painting));
    drag([0.2, 0.5], [0.8, 0.5]);

    const field = host().querySelector<HTMLInputElement>('input[type="text"]')!;
    field.value = 'Meu foguete';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    click('Guardar quadro');

    // O PNG sai de um callback do navegador: espera ele chegar, com limite.
    for (let attempt = 0; attempt < 50 && kept.length === 0; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    expect(kept.length).toBe(1);
    expect(kept[0].title).toBe('Meu foguete');
    expect(kept[0].blob.type).toBe('image/png');
  });

  describe('teclado', () => {
    const press = (key: string, modifiers: KeyboardEventInit = { ctrlKey: true }): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers });
      document.dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    const pressed = (name: string): string | null => button(name).getAttribute('aria-pressed');

    it('Ctrl+K passa para a forma da direita e Ctrl+Shift+K volta para a da esquerda', () => {
      press('k');
      expect(pressed('Linha')).toBe('true');

      press('k');
      expect(pressed('Quadrado')).toBe('true');

      press('K', { ctrlKey: true, shiftKey: true });
      press('K', { ctrlKey: true, shiftKey: true });
      expect(pressed('Hexágono')).toBe('true');
    });

    it('Ctrl+N pega papel novo e Alt+F4 descarta o papel, pedindo confirmação se tem desenho', () => {
      drag([0.2, 0.5], [0.8, 0.5]);

      expect(press('n').defaultPrevented).toBeTrue();
      expect(button('Papel 2').getAttribute('aria-pressed')).toBe('true');
      expect(markCount()).toBe(0);

      drag([0.2, 0.5], [0.8, 0.5]);
      press('F4', { altKey: true });
      expect(button('Descartar mesmo?')).toBeTruthy();

      press('F4', { altKey: true });
      expect(host().querySelectorAll('.studio__paper-tab').length).toBe(1);
      expect(markCount()).withContext('o primeiro papel continua com o desenho').toBe(1);
    });

    it('Ctrl+C copia a folha como imagem', async () => {
      const write = jasmine.createSpy('write').and.resolveTo();
      spyOnProperty(navigator, 'clipboard').and.returnValue({ write } as unknown as Clipboard);
      drag([0.2, 0.5], [0.8, 0.5]);

      press('c');

      for (let attempt = 0; attempt < 50 && write.calls.count() === 0; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }

      expect(write).toHaveBeenCalledTimes(1);
    });

    it('os atalhos não valem enquanto escreve o nome do quadro', () => {
      const field = host().querySelector<HTMLInputElement>('input[type="text"]')!;

      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', ctrlKey: true, bubbles: true }));
      fixture.detectChanges();

      expect(host().querySelectorAll('.studio__paper-tab').length).toBe(1);
    });
  });

  it('copiar cor pega a cor tocada na folha e devolve o pincel', () => {
    click('Verde');
    click('Balde');
    pointer('pointerdown', 0.5, 0.5);
    pointer('pointerup', 0.5, 0.5);
    click('Vermelho');

    click('Copiar cor');
    pointer('pointerdown', 0.5, 0.5);
    pointer('pointerup', 0.5, 0.5);

    expect(button('Pincel').getAttribute('aria-pressed')).toBe('true');
    expect(button('Verde').getAttribute('aria-pressed')).toBe('true');
    expect(markCount()).withContext('copiar a cor não pinta nada').toBe(1);
  });

  it('desenha as formas novas, cheias ou só de contorno', () => {
    for (const shape of ['Oval', 'Triângulo', 'Triângulo retângulo', 'Estrela', 'Coração', 'Pentágono', 'Hexágono']) {
      click(shape);
      drag([0.3, 0.3], [0.7, 0.7]);
    }

    click('Cheio');
    click('Estrela');
    drag([0.3, 0.3], [0.7, 0.7]);

    expect(markCount()).toBe(8);
    expect(pixelAt(0.5, 0.5)).not.toEqual([255, 255, 255, 255]);
  });

  it('cada papel tem o próprio desenho, e trocar de papel mostra o desenho dele', () => {
    drag([0.2, 0.5], [0.8, 0.5]);
    click('Novo papel');

    expect(markCount()).toBe(0);
    expect(pixelAt(0.5, 0.5)).toEqual([255, 255, 255, 255]);

    click('Papel 1');

    expect(markCount()).toBe(1);
    expect(pixelAt(0.5, 0.5)).not.toEqual([255, 255, 255, 255]);
  });

  it('papel em branco sai sem perguntar, e o último papel fica em branco', () => {
    click('Novo papel');
    click('Descartar papel');

    expect(host().querySelectorAll('.studio__paper-tab').length).toBe(1);
    expect(button('Descartar papel').disabled).toBeTrue();
  });

  it('Ctrl+V cola a imagem copiada no meio da folha', async () => {
    const source = document.createElement('canvas');
    source.width = 40;
    source.height = 40;
    const context = source.getContext('2d')!;
    context.fillStyle = '#e01b45';
    context.fillRect(0, 0, 40, 40);
    const blob = await new Promise<Blob>((resolve) => source.toBlob((png) => resolve(png!), 'image/png'));
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], 'figura.png', { type: 'image/png' }));

    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }));

    for (let attempt = 0; attempt < 100 && markCount() === 0; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      fixture.detectChanges();
    }

    expect(markCount()).toBe(1);
    expect(pixelAt(0.5, 0.5)).toEqual([224, 27, 69, 255]);
    expect(pixelAt(0.1, 0.1)).toEqual([255, 255, 255, 255]);
  });

  it('volta com todos os papéis do rascunho, no papel que estava na mesa', () => {
    const first: readonly PaintMark[] = [{ kind: 'balde', color: '#e01b45', point: { x: 10, y: 10 } }];
    localStorage.setItem(PAINT_DRAFT_STORAGE_KEY, JSON.stringify({ version: 2, papers: [first, []], index: 1 }));
    fixture.destroy();

    createStudio();

    expect(host().querySelectorAll('.studio__paper-tab').length).toBe(2);
    expect(button('Papel 2').getAttribute('aria-pressed')).toBe('true');
    expect(markCount()).toBe(0);
  });

  it('volta com o rascunho guardado no aparelho', () => {
    const draft: readonly PaintMark[] = [{ kind: 'balde', color: '#e01b45', point: { x: 10, y: 10 } }];
    localStorage.setItem(PAINT_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    fixture.destroy();

    createStudio();

    expect(markCount()).toBe(1);
    expect(button('Desfazer').disabled).toBeFalse();
  });
});
