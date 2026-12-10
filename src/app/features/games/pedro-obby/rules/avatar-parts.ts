import { DEFAULT_LOOK, findWardrobeItem } from '../data/obby-wardrobe.data';
import type { AvatarLook, HairStyle, HatStyle, WardrobeSlot } from '../models/obby.model';

/**
 * Retângulo do boneco numa grade de 12 × 18: o corpo ocupa de 0 a 12 na
 * largura e de 0 a 18 na altura; cabelo e chapéu sobem acima do zero.
 *
 * A mesma lista desenha o boneco no SVG das telas e no canvas do obby, então
 * o personagem é igual nos dois lugares.
 */
export interface AvatarRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly color: string;
}

export const AVATAR_GRID_WIDTH = 12;
export const AVATAR_GRID_HEIGHT = 18;
/** Até onde a cartola sobe acima da cabeça. */
export const AVATAR_TOP = -4.5;

const INK = '#2a2350';
const GOLD_DARK = '#c98a00';

type Box = readonly [x: number, y: number, width: number, height: number];

const HAIR_BOXES: Readonly<Record<HairStyle, readonly Box[]>> = {
  none: [],
  short: [
    [3, -0.6, 6, 1.8],
    [3, 0, 0.8, 2.6],
    [8.2, 0, 0.8, 2.6],
  ],
  long: [
    [3, -0.6, 6, 1.8],
    [2.4, 0, 1.2, 7],
    [8.4, 0, 1.2, 7],
  ],
  spiky: [
    [3, -0.6, 6, 1.6],
    [3, -1.8, 1.5, 1.3],
    [5.25, -2.2, 1.5, 1.7],
    [7.5, -1.8, 1.5, 1.3],
  ],
};

const HAT_BOXES: Readonly<Record<HatStyle, readonly Box[]>> = {
  none: [],
  cap: [
    [2.8, -1.4, 6.4, 1.8],
    [6.4, -0.1, 4.2, 0.8],
  ],
  crown: [
    [3, -1.6, 6, 1.6],
    [3, -2.8, 1.3, 1.3],
    [5.35, -3.1, 1.3, 1.6],
    [7.7, -2.8, 1.3, 1.3],
  ],
  'top-hat': [
    [2.2, -0.8, 7.6, 0.9],
    [3.5, -4.5, 5, 3.8],
  ],
  helmet: [
    [2.6, -1.6, 6.8, 2.8],
    [2, 0.6, 8, 0.7],
  ],
  bow: [
    [3.8, -1.6, 2, 1.6],
    [6.2, -1.6, 2, 1.6],
    [5.5, -1.3, 1, 1],
  ],
};

/** Faixa de outra cor em alguns chapéus, para eles não parecerem um bloco só. */
const HAT_DETAILS: Readonly<Partial<Record<HatStyle, readonly AvatarRect[]>>> = {
  'top-hat': [{ x: 3.5, y: -1.6, width: 5, height: 0.7, color: '#e8473d' }],
  crown: [{ x: 5.6, y: -1.1, width: 0.8, height: 0.8, color: '#e8473d' }],
  helmet: [{ x: 5.5, y: -1.6, width: 1, height: 2.2, color: GOLD_DARK }],
};

function colorOf(look: AvatarLook, slot: WardrobeSlot): string {
  const item = findWardrobeItem(look[slot]) ?? findWardrobeItem(DEFAULT_LOOK[slot]);

  return item?.color ?? INK;
}

function boxes(list: readonly Box[], color: string): readonly AvatarRect[] {
  return list.map(([x, y, width, height]) => ({ x, y, width, height, color }));
}

/** O boneco de blocos, de trás para a frente, na ordem em que deve ser pintado. */
export function avatarParts(look: AvatarLook): readonly AvatarRect[] {
  const skin = colorOf(look, 'skin');
  const shirt = colorOf(look, 'shirt');
  const pants = colorOf(look, 'pants');
  const hair = findWardrobeItem(look.hair);
  const hat = findWardrobeItem(look.hat);
  const hairStyle: HairStyle = hair?.slot === 'hair' ? hair.style : 'none';
  const hatStyle: HatStyle = hat?.slot === 'hat' ? hat.style : 'none';

  return [
    { x: 2, y: 12, width: 3.8, height: 6, color: pants },
    { x: 6.2, y: 12, width: 3.8, height: 6, color: pants },
    { x: 0, y: 6.4, width: 2, height: 5.6, color: skin },
    { x: 10, y: 6.4, width: 2, height: 5.6, color: skin },
    { x: 2, y: 6, width: 8, height: 6.4, color: shirt },
    { x: 3, y: 0, width: 6, height: 6, color: skin },
    { x: 4.4, y: 2, width: 1, height: 1.3, color: INK },
    { x: 6.6, y: 2, width: 1, height: 1.3, color: INK },
    { x: 4.8, y: 4.1, width: 2.4, height: 0.6, color: INK },
    ...boxes(HAIR_BOXES[hairStyle], hair?.color ?? INK),
    ...boxes(HAT_BOXES[hatStyle], hat?.color ?? INK),
    ...(HAT_DETAILS[hatStyle] ?? []),
  ];
}
