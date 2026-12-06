import { mostUsedColor } from '../block-editor/pixel-grid';
import type { BlockDefinition, CraftContent, ItemDefinition, LootTable, PistonPart, TextureSpec } from '../models/content.model';
import { type CustomBlock, extendedPistonId, isCustomBlockId, type PixelGrid } from '../models/custom-block.model';
import { assertContentIntegrity } from './content-integrity';
import { HAND_ATTACK_COOLDOWN_MS, HAND_DAMAGE, HAND_KNOCKBACK } from './parsers/parse-items';

/**
 * Os blocos pintados em "Criar bloco" viram conteúdo do jogo.
 *
 * Cada um ganha o bloco, o item que o coloca e a tabela de drop que devolve o
 * item ao quebrar — as mesmas três peças de um bloco do JSON. Daqui em
 * diante, o motor não sabe que o bloco foi pintado pela criança.
 */

/** Quebra rápido, com a mão mesmo: o bloco é da criança, ela não precisa de picareta para mudá-lo de lugar. */
const CUSTOM_BLOCK_HARDNESS = 1;

const CUSTOM_BLOCK_STACK = 64;

/**
 * O pistão pintado funciona como o Pistão do jogo: o mesmo braço, puxando o
 * mesmo bloco de slime. Só o desenho é o da criança.
 */
const PISTON_MODEL_ID = 'piston';

export function withCustomBlocks(content: CraftContent, customBlocks: readonly CustomBlock[]): CraftContent {
  if (customBlocks.length === 0) {
    return content;
  }

  const reserved = content.blocks.find((block) => isCustomBlockId(block.id));

  // O prefixo é dos blocos pintados: um bloco do JSON com ele trocaria de desenho conforme o aparelho.
  if (reserved) {
    throw new Error(`O id "${reserved.id}" é reservado para os blocos pintados em Criar bloco.`);
  }

  const extended: CraftContent = {
    ...content,
    blocks: [...content.blocks, ...customBlocks.flatMap((block) => customBlockDefinitions(block, content))],
    items: [...content.items, ...customBlocks.map(customBlockItem)],
    lootTables: [...content.lootTables, ...customBlocks.map(customBlockLoot)],
  };

  assertContentIntegrity(extended);

  return extended;
}

/**
 * O bloco de construir é um bloco só. O pistão pintado são dois, como o do
 * JSON: o recolhido (o que vai para a mochila) e o esticado, os dois com o
 * desenho da criança e devolvendo o mesmo item ao quebrar.
 */
function customBlockDefinitions(block: CustomBlock, content: CraftContent): readonly BlockDefinition[] {
  const plain = customBlockDefinition(block);

  if (block.kind === 'block') {
    return [plain];
  }

  const piston = pistonModel(content);
  const extendedId = extendedPistonId(block.id);

  return [
    { ...plain, circuit: { role: 'receiver', powered: false, switchesInto: extendedId }, piston },
    { ...plain, id: extendedId, name: `${block.name} esticado`, circuit: { role: 'receiver', powered: true, switchesInto: block.id }, piston },
  ];
}

function pistonModel(content: CraftContent): PistonPart {
  const piston = content.blocks.find((block) => block.id === PISTON_MODEL_ID)?.piston;

  if (!piston) {
    throw new Error(`O pistão pintado em Criar bloco precisa do bloco "${PISTON_MODEL_ID}" com "piston" no conteúdo.`);
  }

  return piston;
}

/** O bloco com o desenho da criança, do jeito que aparece no quadro e na prévia. */
export function customBlockDefinition(block: CustomBlock): BlockDefinition {
  const side = pixelTexture(block.design.side);

  return {
    id: block.id,
    name: block.name,
    shape: 'cube',
    solid: true,
    transparent: false,
    hardness: CUSTOM_BLOCK_HARDNESS,
    tool: null,
    minTier: 0,
    drops: block.id,
    light: 0,
    collisionHeight: 1,
    replaceable: false,
    pairsVertically: false,
    toggleInto: null,
    interaction: null,
    blastResistant: false,
    explosive: null,
    portal: null,
    circuit: null,
    piston: null,
    stacksInto: null,
    attachedTo: null,
    wallVariants: null,
    mapColor: mostUsedColor(block.design.top),
    textures: { top: pixelTexture(block.design.top), side, bottom: side },
  };
}

function customBlockItem(block: CustomBlock): ItemDefinition {
  return {
    id: block.id,
    name: block.name,
    kind: 'block',
    maxStack: CUSTOM_BLOCK_STACK,
    icon: { type: 'block', block: block.id },
    places: block.id,
    plants: null,
    tool: null,
    durability: null,
    damage: HAND_DAMAGE,
    attackCooldownMs: HAND_ATTACK_COOLDOWN_MS,
    knockback: HAND_KNOCKBACK,
    ranged: null,
    heal: null,
    leftover: null,
    bucket: null,
    fertilizer: null,
    vehicle: null,
    summons: null,
  };
}

function customBlockLoot(block: CustomBlock): LootTable {
  return { id: block.id, entries: [{ item: block.id, min: 1, max: 1, chance: 1 }] };
}

function pixelTexture(grid: PixelGrid): TextureSpec {
  return { pattern: 'pixels', colors: grid, detail: null, label: null };
}
