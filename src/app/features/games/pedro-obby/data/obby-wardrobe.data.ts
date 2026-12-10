import type { AvatarLook, WardrobeItem, WardrobeSlot } from '../models/obby.model';

export interface WardrobeSlotInfo {
  readonly slot: WardrobeSlot;
  readonly label: string;
  readonly emoji: string;
}

/** As partes na ordem em que aparecem no "Criar personagem" e na loja. */
export const WARDROBE_SLOTS: readonly WardrobeSlotInfo[] = [
  { slot: 'skin', label: 'Pele', emoji: '🖐️' },
  { slot: 'hair', label: 'Cabelo', emoji: '💇' },
  { slot: 'shirt', label: 'Camiseta', emoji: '👕' },
  { slot: 'pants', label: 'Calça', emoji: '👖' },
  { slot: 'hat', label: 'Chapéu', emoji: '🎩' },
];

/**
 * O guarda-roupa inteiro. Itens de preço zero já vêm com o jogo; os outros
 * são comprados na loja com Pedrocoins, ganhas no obby.
 */
export const WARDROBE: readonly WardrobeItem[] = [
  { id: 'skin-peach', slot: 'skin', name: 'Pêssego', color: '#f6c9a0', price: 0 },
  { id: 'skin-tan', slot: 'skin', name: 'Morena', color: '#c98b5b', price: 0 },
  { id: 'skin-brown', slot: 'skin', name: 'Marrom', color: '#8d5a36', price: 0 },
  { id: 'skin-dark', slot: 'skin', name: 'Escura', color: '#5c3a22', price: 0 },
  { id: 'skin-yellow', slot: 'skin', name: 'Amarela de bloco', color: '#f5d33d', price: 0 },
  { id: 'skin-green', slot: 'skin', name: 'Verde de monstrinho', color: '#7fd45b', price: 25 },

  { id: 'hair-none', slot: 'hair', name: 'Sem cabelo', color: '#000000', style: 'none', price: 0 },
  { id: 'hair-short-brown', slot: 'hair', name: 'Curto castanho', color: '#5a3a1e', style: 'short', price: 0 },
  { id: 'hair-short-black', slot: 'hair', name: 'Curto preto', color: '#1f1b24', style: 'short', price: 0 },
  { id: 'hair-long-blond', slot: 'hair', name: 'Comprido loiro', color: '#f2c94c', style: 'long', price: 0 },
  { id: 'hair-spiky-blue', slot: 'hair', name: 'Espetado azul', color: '#3d7be8', style: 'spiky', price: 20 },
  { id: 'hair-long-pink', slot: 'hair', name: 'Comprido rosa', color: '#ff5fa2', style: 'long', price: 30 },

  { id: 'shirt-red', slot: 'shirt', name: 'Vermelha', color: '#e8473d', price: 0 },
  { id: 'shirt-blue', slot: 'shirt', name: 'Azul', color: '#2f7de1', price: 0 },
  { id: 'shirt-green', slot: 'shirt', name: 'Verde', color: '#3cb371', price: 0 },
  { id: 'shirt-purple', slot: 'shirt', name: 'Roxa', color: '#8a5cf6', price: 15 },
  { id: 'shirt-gold', slot: 'shirt', name: 'Dourada', color: '#f2b705', price: 40 },
  { id: 'shirt-black', slot: 'shirt', name: 'Preta de ninja', color: '#22202b', price: 35 },

  { id: 'pants-blue', slot: 'pants', name: 'Jeans', color: '#2b4c8c', price: 0 },
  { id: 'pants-gray', slot: 'pants', name: 'Cinza', color: '#6b7280', price: 0 },
  { id: 'pants-black', slot: 'pants', name: 'Preta', color: '#1f2933', price: 0 },
  { id: 'pants-orange', slot: 'pants', name: 'Laranja', color: '#f08a24', price: 15 },
  { id: 'pants-white', slot: 'pants', name: 'Branca', color: '#f4f4f8', price: 20 },

  { id: 'hat-none', slot: 'hat', name: 'Sem chapéu', color: '#000000', style: 'none', price: 0 },
  { id: 'hat-cap-red', slot: 'hat', name: 'Boné vermelho', color: '#d7263d', style: 'cap', price: 0 },
  { id: 'hat-bow-pink', slot: 'hat', name: 'Laço rosa', color: '#ff5fa2', style: 'bow', price: 20 },
  { id: 'hat-helmet', slot: 'hat', name: 'Capacete de obra', color: '#ffcf3f', style: 'helmet', price: 30 },
  { id: 'hat-top', slot: 'hat', name: 'Cartola', color: '#2a2350', style: 'top-hat', price: 45 },
  { id: 'hat-crown', slot: 'hat', name: 'Coroa', color: '#f2b705', style: 'crown', price: 60 },
];

const ITEMS_BY_ID: ReadonlyMap<string, WardrobeItem> = new Map(WARDROBE.map((item) => [item.id, item]));

export function findWardrobeItem(id: string): WardrobeItem | undefined {
  return ITEMS_BY_ID.get(id);
}

export function itemsForSlot(slot: WardrobeSlot): readonly WardrobeItem[] {
  return WARDROBE.filter((item) => item.slot === slot);
}

/** O primeiro boneco do jogo, para o "Testar" funcionar antes de a criança criar o seu. */
export const DEFAULT_LOOK: AvatarLook = {
  skin: 'skin-peach',
  hair: 'hair-short-brown',
  shirt: 'shirt-red',
  pants: 'pants-blue',
  hat: 'hat-cap-red',
};

export const DEFAULT_CHARACTER_NAME = 'Pedro';
