import { PASTED_IMAGE_SCALE } from '../data/paint.data';
import type { PaintMark } from '../models/paint.model';
import { PaintImageStore, preparePastedImage } from './paint-images';

const PAPER_WIDTH = 1280;
const PAPER_HEIGHT = 800;

function pngBlob(width: number, height: number): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#2ba8e0';
  context.fillRect(0, 0, width, height);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('o canvas não gerou PNG'))), 'image/png'),
  );
}

describe('imagem colada no Pedro Paint', () => {
  it('imagem pequena entra do tamanho que é, no meio da folha', async () => {
    const pasted = await preparePastedImage(await pngBlob(200, 100), PAPER_WIDTH, PAPER_HEIGHT);

    expect(pasted?.mark).toEqual(
      jasmine.objectContaining({ kind: 'imagem', x: 540, y: 350, width: 200, height: 100 }),
    );
    expect(pasted?.mark.src.startsWith('data:image/')).toBeTrue();
  });

  it('imagem grande diminui para caber na folha, sem esticar', async () => {
    const pasted = await preparePastedImage(await pngBlob(4000, 1000), PAPER_WIDTH, PAPER_HEIGHT);
    const width = PAPER_WIDTH * PASTED_IMAGE_SCALE;

    expect(pasted?.mark.width).toBe(width);
    expect(pasted?.mark.height).toBe(Math.round(width / 4));
  });

  it('arquivo que não é imagem falha, para o estúdio avisar a criança', async () => {
    await expectAsync(
      preparePastedImage(new Blob(['não sou imagem'], { type: 'image/png' }), PAPER_WIDTH, PAPER_HEIGHT),
    ).toBeRejected();
  });

  it('carrega as imagens do rascunho e acha cada uma pela origem', async () => {
    const pasted = await preparePastedImage(await pngBlob(10, 10), PAPER_WIDTH, PAPER_HEIGHT);
    const store = new PaintImageStore();
    const marks: readonly PaintMark[] = pasted ? [pasted.mark] : [];

    expect(store.lookup(marks[0]?.kind === 'imagem' ? marks[0].src : '')).toBeNull();

    await store.loadFrom(marks);

    expect(marks[0]?.kind === 'imagem' ? store.lookup(marks[0].src) : null).not.toBeNull();
  });

  it('imagem quebrada do rascunho fica de fora sem derrubar o quadro', async () => {
    const store = new PaintImageStore();
    const broken: PaintMark = { kind: 'imagem', src: 'data:image/png;base64,AAAA', x: 0, y: 0, width: 5, height: 5 };
    spyOn(console, 'error');

    await store.loadFrom([broken]);

    expect(store.lookup(broken.src)).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});
