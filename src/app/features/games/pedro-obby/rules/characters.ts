import { findWardrobeItem, WARDROBE_SLOTS } from '../data/obby-wardrobe.data';
import type { AvatarLook, ObbyCharacter, ObbyResult, ObbyState } from '../models/obby.model';
import { ownsItem } from './wardrobe';

export const MAX_CHARACTERS = 12;
export const MAX_NAME_LENGTH = 16;

/** Letras (com acento), números, espaço, hífen e sublinhado: o nome aparece em cima do boneco. */
const NAME_PATTERN = /^[\p{L}\p{N} _-]+$/u;

/** O nome limpo, ou `null` se não serve para aparecer em cima do boneco. */
export function normalizeCharacterName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');

  if (name.length === 0 || name.length > MAX_NAME_LENGTH || !NAME_PATTERN.test(name)) {
    return null;
  }

  return name;
}

/** Cria o boneco com o visual escolhido e já deixa ele escolhido para jogar. */
export function createCharacter(state: ObbyState, rawName: string, look: AvatarLook, id: string): ObbyResult {
  const name = normalizeCharacterName(rawName);

  if (!name) {
    return { ok: false, reason: 'invalid-name' };
  }

  if (state.characters.length >= MAX_CHARACTERS) {
    return { ok: false, reason: 'too-many-characters' };
  }

  if (!isLookAvailable(state, look)) {
    return { ok: false, reason: 'item-locked' };
  }

  const character: ObbyCharacter = { id, name, look };

  return { ok: true, state: { ...state, characters: [...state.characters, character], selectedCharacterId: id } };
}

export function selectCharacter(state: ObbyState, id: string): ObbyResult {
  if (!state.characters.some((character) => character.id === id)) {
    return { ok: false, reason: 'unknown-character' };
  }

  return { ok: true, state: { ...state, selectedCharacterId: id } };
}

/** Apaga o boneco. O último fica: sem nenhum, não teria com quem testar o obby. */
export function deleteCharacter(state: ObbyState, id: string): ObbyResult {
  if (!state.characters.some((character) => character.id === id)) {
    return { ok: false, reason: 'unknown-character' };
  }

  if (state.characters.length === 1) {
    return { ok: false, reason: 'last-character' };
  }

  const characters = state.characters.filter((character) => character.id !== id);
  const selectedCharacterId = state.selectedCharacterId === id ? characters[0].id : state.selectedCharacterId;

  return { ok: true, state: { ...state, characters, selectedCharacterId } };
}

export function selectedCharacter(state: ObbyState): ObbyCharacter {
  return state.characters.find((character) => character.id === state.selectedCharacterId) ?? state.characters[0];
}

/** Cada parte precisa ser um item daquela parte, e já comprado ou de graça. */
function isLookAvailable(state: ObbyState, look: AvatarLook): boolean {
  return WARDROBE_SLOTS.every(({ slot }) => {
    const item = findWardrobeItem(look[slot]);

    return item?.slot === slot && ownsItem(state, item.id);
  });
}
