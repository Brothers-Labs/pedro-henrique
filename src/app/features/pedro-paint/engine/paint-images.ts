import { MAX_IMAGE_SOURCE_LENGTH, PASTED_IMAGE_QUALITY, PASTED_IMAGE_SCALE } from '../data/paint.data';
import type { ImageMark, PaintMark } from '../models/paint.model';
import type { PaintImageLookup } from './paint-render';

/**
 * Imagens coladas no Pedro Paint.
 *
 * A imagem colada é reduzida para caber na folha e guardada como data URL
 * dentro da marca. As imagens já carregadas ficam aqui, prontas para a
 * pintura, que não pode esperar carregamento.
 */
export class PaintImageStore {
  private readonly images = new Map<string, CanvasImageSource>();

  readonly lookup: PaintImageLookup = (src) => this.images.get(src) ?? null;

  add(src: string, image: CanvasImageSource): void {
    this.images.set(src, image);
  }

  /**
   * Carrega as imagens das marcas que ainda não estão prontas.
   *
   * Uma imagem que não carrega fica de fora da folha, e o resto do quadro
   * continua: não vale perder o desenho inteiro por causa de uma colagem.
   */
  async loadFrom(marks: readonly PaintMark[]): Promise<void> {
    const missing = new Set(
      marks.flatMap((mark) => (mark.kind === 'imagem' && !this.images.has(mark.src) ? [mark.src] : [])),
    );

    await Promise.all([...missing].map((src) => this.load(src)));
  }

  private async load(src: string): Promise<void> {
    const image = new Image();

    image.src = src;

    try {
      await image.decode();
      this.images.set(src, image);
    } catch (error) {
      console.error('Pedro Paint: uma imagem colada do rascunho não pôde ser aberta.', error);
    }
  }
}

/** A imagem pronta para entrar na folha e a marca que a guarda. */
export interface PastedImage {
  readonly mark: ImageMark;
  readonly image: CanvasImageSource;
}

/**
 * Prepara a imagem colada: reduz para caber na folha, centraliza e guarda
 * como data URL. `null` quando nem reduzida ela cabe no rascunho.
 */
export async function preparePastedImage(blob: Blob, paperWidth: number, paperHeight: number): Promise<PastedImage | null> {
  const bitmap = await createImageBitmap(blob);

  try {
    const scale = Math.min(
      1,
      (paperWidth * PASTED_IMAGE_SCALE) / bitmap.width,
      (paperHeight * PASTED_IMAGE_SCALE) / bitmap.height,
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');

    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);

    const src = toCompactDataUrl(canvas);

    if (src.length > MAX_IMAGE_SOURCE_LENGTH) {
      return null;
    }

    return {
      image: canvas,
      mark: {
        kind: 'imagem',
        src,
        x: Math.round((paperWidth - width) / 2),
        y: Math.round((paperHeight - height) / 2),
        width,
        height,
      },
    };
  } finally {
    bitmap.close();
  }
}

/** WebP é bem mais leve no rascunho; o navegador que não sabe gerar WebP devolve PNG. */
function toCompactDataUrl(canvas: HTMLCanvasElement): string {
  const webp = canvas.toDataURL('image/webp', PASTED_IMAGE_QUALITY);

  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}
