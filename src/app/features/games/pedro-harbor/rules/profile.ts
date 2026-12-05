import type { HarborProfile, HarborState } from '../models/harbor.model';

export const HARBOR_AVATARS: readonly string[] = ['🧒', '👦', '👧', '🦸', '🧜', '🐬', '🦀', '🐳'];
export const MAX_PROFILE_NAME_LENGTH = 16;
export const DEFAULT_PROFILE: HarborProfile = { name: 'Pedro', avatar: '🧒' };

/** Nome limpo e com tamanho seguro; vazio quando não sobra nada para mostrar. */
export function normalizeProfileName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_PROFILE_NAME_LENGTH);
}

export function isHarborAvatar(value: unknown): value is string {
  return typeof value === 'string' && HARBOR_AVATARS.includes(value);
}

export function renameProfile(state: HarborState, name: string): HarborState | null {
  const normalized = normalizeProfileName(name);

  return normalized === '' ? null : { ...state, profile: { ...state.profile, name: normalized } };
}

export function chooseAvatar(state: HarborState, avatar: string): HarborState | null {
  return isHarborAvatar(avatar) ? { ...state, profile: { ...state.profile, avatar } } : null;
}
