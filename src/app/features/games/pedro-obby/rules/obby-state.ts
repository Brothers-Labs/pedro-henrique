import { DEFAULT_CHARACTER_NAME, DEFAULT_LOOK, findWardrobeItem } from '../data/obby-wardrobe.data';
import type { AvatarLook, ObbyCharacter, ObbyState, WardrobeSlot } from '../models/obby.model';
import { MAX_CHARACTERS, normalizeCharacterName } from './characters';
import { isFreeItem } from './wardrobe';

export const DEFAULT_CHARACTER_ID = 'pedro';


export function createInitialState(): ObbyState {
  return {
    version: 1,
    coins: 0,
    characters: [{ id: DEFAULT_CHARACTER_ID, name: DEFAULT_CHARACTER_NAME, look: DEFAULT_LOOK }],
    selectedCharacterId: DEFAULT_CHARACTER_ID,
    ownedItemIds: [],
    bestTimeMs: null,
    finishes: 0,
  };
}


/**
 * Lê o que estava guardado no aparelho, parte por parte.
 *
 * O `localStorage` pode ter qualquer coisa: uma versão antiga, um JSON
 * cortado ou algo editado à mão. Cada parte inválida volta ao valor inicial
 * sem derrubar as outras — perder um personagem é ruim, perder as moedas
 * junto seria pior.
 */
export function parseObbyState(raw: string | null): ObbyState {
  const initial = createInitialState();
  const data = parseJsonObject(raw);

  if (!data || data['version'] !== 1) {
    return initial;
  }

  const ownedItemIds = parseOwnedItems(data['ownedItemIds']);
  const characters = parseCharacters(data['characters']);
  const validCharacters = characters.length > 0 ? characters : initial.characters;
  const selected = typeof data['selectedCharacterId'] === 'string' ? data['selectedCharacterId'] : '';

  return {
    version: 1,
    coins: parseCount(data['coins']),
    characters: validCharacters,
    selectedCharacterId: validCharacters.some((character) => character.id === selected) ? selected : validCharacters[0].id,
    ownedItemIds,
    bestTimeMs: parseBestTime(data['bestTimeMs']),
    finishes: parseCount(data['finishes']),
  };
}

function parseJsonObject(raw: string | null): Readonly<Record<string, unknown>> | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseCount(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function parseBestTime(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

function parseOwnedItems(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const paidIds = value.filter(
    (id): id is string => typeof id === 'string' && findWardrobeItem(id) !== undefined && !isFreeItem(id),
  );

  return [...new Set(paidIds)];
}

function parseCharacters(value: unknown): readonly ObbyCharacter[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const seenIds = new Set<string>();
  const characters: ObbyCharacter[] = [];

  for (const entry of value) {
    const character = parseCharacter(entry);

    if (character && !seenIds.has(character.id) && characters.length < MAX_CHARACTERS) {
      seenIds.add(character.id);
      characters.push(character);
    }
  }

  return characters;
}

function parseCharacter(value: unknown): ObbyCharacter | null {
  if (!isRecord(value) || typeof value['id'] !== 'string' || value['id'].length === 0) {
    return null;
  }

  const name = typeof value['name'] === 'string' ? normalizeCharacterName(value['name']) : null;
  const look = parseLook(value['look']);

  return name && look ? { id: value['id'], name, look } : null;
}

function parseLook(value: unknown): AvatarLook | null {
  if (!isRecord(value)) {
    return null;
  }

  const pick = (slot: WardrobeSlot): string => {
    const itemId = value[slot];
    const item = typeof itemId === 'string' ? findWardrobeItem(itemId) : undefined;

    return item?.slot === slot ? item.id : DEFAULT_LOOK[slot];
  };

  return { skin: pick('skin'), hair: pick('hair'), shirt: pick('shirt'), pants: pick('pants'), hat: pick('hat') };
}
