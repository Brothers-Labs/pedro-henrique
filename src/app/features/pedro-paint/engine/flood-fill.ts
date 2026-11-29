/**
 * Balde de tinta sobre pixels crus, sem canvas.
 *
 * Varredura por linhas: pinta o trecho horizontal inteiro em volta do ponto
 * e só empilha o começo de cada trecho vizinho de cima e de baixo. Na folha
 * de 1 milhão de pixels isso fica em poucos milissegundos, e a pilha cresce
 * com o número de trechos, não de pixels — um toque nunca estoura a memória.
 */

export interface RgbaColor {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
  readonly alpha: number;
}

/** Imagem crua no formato do `ImageData`: 4 bytes por pixel, linha a linha. */
export interface PixelBuffer {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

const HEX_COLOR_PATTERN = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

/** Lê `#rrggbb`. Qualquer outro formato é erro de programação, não de usuário. */
export function parseHexColor(hex: string): RgbaColor {
  const match = HEX_COLOR_PATTERN.exec(hex);

  if (!match) {
    throw new Error(`Cor "${hex}" não está no formato #rrggbb.`);
  }

  const [, red, green, blue] = match;

  return {
    red: Number.parseInt(red, 16),
    green: Number.parseInt(green, 16),
    blue: Number.parseInt(blue, 16),
    alpha: 255,
  };
}

/**
 * Pinta a área contínua de cor parecida com a do ponto tocado.
 *
 * @param tolerance maior diferença aceita em qualquer canal (0–255).
 * @returns quantos pixels mudaram de cor; 0 quando o toque cai fora da folha
 * ou numa área que já tem a cor escolhida.
 */
export function floodFill(
  buffer: PixelBuffer,
  startX: number,
  startY: number,
  color: RgbaColor,
  tolerance: number,
): number {
  const { data, width, height } = buffer;
  const seedX = Math.floor(startX);
  const seedY = Math.floor(startY);

  if (seedX < 0 || seedY < 0 || seedX >= width || seedY >= height) {
    return 0;
  }

  const seedIndex = seedY * width + seedX;

  if (distanceToColor(data, seedIndex, color) === 0) {
    return 0;
  }

  const target = readPixel(data, seedIndex);

  // Marca o que já foi pintado: com tolerância, a cor nova pode continuar
  // "parecida" com a do alvo e o balde voltaria aos mesmos pixels para sempre.
  const visited = new Uint8Array(width * height);
  const isFillable = (index: number): boolean =>
    visited[index] === 0 && distanceToColor(data, index, target) <= tolerance;

  const pending: number[] = [seedIndex];
  let paintedCount = 0;

  for (let seed = pending.pop(); seed !== undefined; seed = pending.pop()) {
    if (!isFillable(seed)) {
      continue;
    }

    const y = Math.floor(seed / width);
    const rowStart = y * width;
    let left = seed - rowStart;
    let right = left;

    while (left > 0 && isFillable(rowStart + left - 1)) {
      left -= 1;
    }

    while (right < width - 1 && isFillable(rowStart + right + 1)) {
      right += 1;
    }

    for (let x = left; x <= right; x += 1) {
      const index = rowStart + x;

      writePixel(data, index, color);
      visited[index] = 1;
    }

    paintedCount += right - left + 1;

    if (y > 0) {
      queueSpanStarts(pending, rowStart - width, left, right, isFillable);
    }

    if (y < height - 1) {
      queueSpanStarts(pending, rowStart + width, left, right, isFillable);
    }
  }

  return paintedCount;
}

/** Empilha só o primeiro pixel de cada trecho pintável da linha vizinha. */
function queueSpanStarts(
  pending: number[],
  rowStart: number,
  left: number,
  right: number,
  isFillable: (index: number) => boolean,
): void {
  let isInsideSpan = false;

  for (let x = left; x <= right; x += 1) {
    const index = rowStart + x;

    if (!isFillable(index)) {
      isInsideSpan = false;
      continue;
    }

    if (!isInsideSpan) {
      pending.push(index);
      isInsideSpan = true;
    }
  }
}

function readPixel(data: Uint8ClampedArray, index: number): RgbaColor {
  const offset = index * 4;

  return {
    red: data[offset],
    green: data[offset + 1],
    blue: data[offset + 2],
    alpha: data[offset + 3],
  };
}

function writePixel(data: Uint8ClampedArray, index: number, color: RgbaColor): void {
  const offset = index * 4;

  data[offset] = color.red;
  data[offset + 1] = color.green;
  data[offset + 2] = color.blue;
  data[offset + 3] = color.alpha;
}

/**
 * Maior diferença entre os canais do pixel e a cor: simples e suficiente para
 * bordas suavizadas. Lê o buffer direto porque roda uma vez por pixel.
 */
function distanceToColor(data: Uint8ClampedArray, index: number, color: RgbaColor): number {
  const offset = index * 4;

  return Math.max(
    Math.abs(data[offset] - color.red),
    Math.abs(data[offset + 1] - color.green),
    Math.abs(data[offset + 2] - color.blue),
    Math.abs(data[offset + 3] - color.alpha),
  );
}
