/**
 * Saída de imagens desenhadas em canvas: PNG, nome de arquivo e download.
 *
 * Fica fora do Pedro Paint porque não sabe nada de pintura: qualquer tela que
 * desenhe em canvas salva o arquivo com o mesmo formato de nome.
 */

/** Converte a folha em PNG. `null` quando o navegador não consegue gerar a imagem. */
export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

/**
 * Nome de arquivo seguro a partir do que a criança escreveu.
 *
 * Tira acentos e símbolos: "Meu dinossauro!" vira "meu-dinossauro".
 */
export function toImageFileName(title: string, fallback: string): string {
  const cleaned = title
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `${cleaned || fallback}.png`;
}

/** Baixa o arquivo pelo navegador, sem abrir outra aba. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.click();

  URL.revokeObjectURL(url);
}
