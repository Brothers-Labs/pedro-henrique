import { DEFAULT_LOOK, paletteFor } from '../../../config/character.config';
import { HEROES } from '../../../config/hero.config';
import { BIG_BOOT_COLOR, bigBootParts } from './big-boot-parts';
import { characterParts } from './character-parts';

/** Altura do ponto mais alto das peças. */
const topOf = (parts: readonly { readonly y: number; readonly height: number }[]): number =>
  Math.max(...parts.map((part) => part.y + part.height / 2));

const bottomOf = (parts: readonly { readonly y: number; readonly height: number }[]): number =>
  Math.min(...parts.map((part) => part.y - part.height / 2));

describe('Bota grande', () => {
  for (const hero of HEROES) {
    it(`${hero.name} vai dentro da bota, com a cabeça de fora`, () => {
      const parts = characterParts(paletteFor(DEFAULT_LOOK, hero.id));
      const boot = bigBootParts(parts.shoulderY);
      const rimTop = topOf(boot);

      expect(bottomOf(boot)).withContext('a bota vai até o chão').toBeLessThanOrEqual(0);
      expect(rimTop).withContext('o corpo some dentro da bota').toBeGreaterThanOrEqual(parts.shoulderY);
      expect(topOf(parts.upperBody) - rimTop).withContext('a cabeça fica de fora').toBeGreaterThan(0.3);
    });
  }

  it('é verde, como a Bota do jogo, e mais larga que o tronco', () => {
    const boot = bigBootParts(0.84);

    expect(boot.some((part) => part.color === BIG_BOOT_COLOR)).toBeTrue();
    expect(Math.max(...boot.map((part) => part.width))).toBeGreaterThan(0.6);
  });
});
