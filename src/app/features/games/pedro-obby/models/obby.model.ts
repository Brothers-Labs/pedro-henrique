/** As partes do boneco que a criança escolhe no "Criar personagem". */
export type WardrobeSlot = 'skin' | 'hair' | 'shirt' | 'pants' | 'hat';

export type HairStyle = 'none' | 'short' | 'long' | 'spiky';
export type HatStyle = 'none' | 'cap' | 'crown' | 'top-hat' | 'helmet' | 'bow';

interface WardrobeItemBase {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  /** Preço em Pedrocoins; zero quer dizer que já vem com o jogo. */
  readonly price: number;
}

export interface ColorItem extends WardrobeItemBase {
  readonly slot: 'skin' | 'shirt' | 'pants';
}

export interface HairItem extends WardrobeItemBase {
  readonly slot: 'hair';
  readonly style: HairStyle;
}

export interface HatItem extends WardrobeItemBase {
  readonly slot: 'hat';
  readonly style: HatStyle;
}

export type WardrobeItem = ColorItem | HairItem | HatItem;

/** O boneco montado: um item do guarda-roupa para cada parte. */
export type AvatarLook = Readonly<Record<WardrobeSlot, string>>;

export interface ObbyCharacter {
  readonly id: string;
  readonly name: string;
  readonly look: AvatarLook;
}

/** Tudo o que o Pedro Obby guarda no aparelho. */
export interface ObbyState {
  readonly version: 1;
  readonly coins: number;
  readonly characters: readonly ObbyCharacter[];
  readonly selectedCharacterId: string;
  readonly ownedItemIds: readonly string[];
  /** Melhor tempo para chegar ao fim do obby, em milissegundos. */
  readonly bestTimeMs: number | null;
  readonly finishes: number;
}

export type ObbyFailure =
  | 'invalid-name'
  | 'too-many-characters'
  | 'item-locked'
  | 'unknown-item'
  | 'already-owned'
  | 'not-enough-coins'
  | 'last-character'
  | 'unknown-character';

export type ObbyResult = { readonly ok: true; readonly state: ObbyState } | { readonly ok: false; readonly reason: ObbyFailure };

/* ------------------------------------------------------------------ */
/* O percurso                                                          */
/* ------------------------------------------------------------------ */

/**
 * Tipos de peça do obby.
 *
 * - `ground`: chão comum;
 * - `lava`: encostar volta ao último checkpoint;
 * - `moving`: plataforma que vai e volta e leva quem está em cima;
 * - `bounce`: pula-pula que joga bem alto;
 * - `checkpoint`: bandeira; cair depois dela volta para cá;
 * - `finish`: a chegada.
 */
export type PlatformKind = 'ground' | 'lava' | 'moving' | 'bounce' | 'checkpoint' | 'finish';

/** Ida e volta de uma plataforma que mexe: até `dx`/`dy` e de volta, em `periodSeconds`. */
export interface PlatformMotion {
  readonly dx: number;
  readonly dy: number;
  readonly periodSeconds: number;
}

/** Peça do percurso. `x`/`y` é o canto de cima à esquerda; o `y` cresce para baixo, como na tela. */
export interface CoursePlatform {
  readonly id: string;
  readonly kind: PlatformKind;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly motion?: PlatformMotion;
}

export interface CourseCoin {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface CourseStage {
  readonly name: string;
  readonly emoji: string;
  readonly description: string;
}

export interface ObbyCourse {
  readonly name: string;
  readonly spawn: { readonly x: number; readonly y: number };
  readonly stages: readonly CourseStage[];
  readonly platforms: readonly CoursePlatform[];
  readonly coins: readonly CourseCoin[];
  /** Abaixo desta altura o boneco caiu do percurso. */
  readonly fallLimitY: number;
}
