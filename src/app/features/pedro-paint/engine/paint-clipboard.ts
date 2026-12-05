/**
 * Área de transferência do Pedro Paint: copiar a folha e colar imagens.
 *
 * Nem todo navegador deixa uma página mexer em imagens na área de
 * transferência. Cada função devolve se conseguiu, e quem chama avisa a
 * criança — nunca falha calada.
 */

/** Copia a imagem; `false` quando o navegador não deixa ou recusa. */
export async function copyImageToClipboard(blob: Blob): Promise<boolean> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    return false;
  }

  try {
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    return true;
  } catch (error) {
    console.warn('Pedro Paint: o navegador recusou copiar a imagem.', error);
    return false;
  }
}

/** A imagem que veio no Ctrl+V, se veio uma. */
export function imageFromPasteEvent(event: ClipboardEvent): File | null {
  const files = event.clipboardData ? [...event.clipboardData.files] : [];

  return files.find((file) => file.type.startsWith('image/')) ?? null;
}

/**
 * Lê a imagem da área de transferência pelo botão de colar.
 *
 * O navegador pode pedir permissão; `null` quando não há imagem ou quando
 * a leitura é recusada.
 */
export async function readImageFromClipboard(): Promise<Blob | null> {
  if (!navigator.clipboard?.read) {
    return null;
  }

  try {
    for (const item of await navigator.clipboard.read()) {
      const type = item.types.find((candidate) => candidate.startsWith('image/'));

      if (type) {
        return await item.getType(type);
      }
    }

    return null;
  } catch (error) {
    console.warn('Pedro Paint: o navegador recusou ler a área de transferência.', error);
    return null;
  }
}
