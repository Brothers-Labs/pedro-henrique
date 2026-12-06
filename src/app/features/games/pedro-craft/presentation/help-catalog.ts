import type { CraftCatalog } from '../content/craft-catalog';
import { recipeRequirements } from '../engine/simulation/crafting';
import { blockMusicNote } from '../engine/simulation/music-notes';
import type {
  CraftingStation,
  CreatureInteraction,
  ItemAmount,
  ItemDefinition,
  MusicNote,
  NoteAccidental,
  NoteDuration,
  NoteLetter,
  ToolType,
} from '../models/content.model';
import { isCustomBlockId } from '../models/custom-block.model';

/**
 * A parte da ajuda que se escreve sozinha, a partir do conteúdo.
 *
 * Receitas, fornalha e a lista de itens saem dos mesmos JSON que o jogo lê:
 * um item novo no conteúdo já aparece na ajuda, com figura, para que serve e
 * como conseguir.
 */

const LIST = new Intl.ListFormat('pt-BR', { type: 'conjunction' });
const ALTERNATIVES = new Intl.ListFormat('pt-BR', { type: 'disjunction' });

/** No Criativo a mochila tem todos os itens: é o caminho de quem não sai de receita, drop nem colheita. */
const CREATIVE_ONLY_OBTAIN = 'Pegue na mochila do modo Criativo.';

/** O bloco pintado nasce na tela Criar bloco, e não de receita, drop nem colheita. */
const CUSTOM_BLOCK_OBTAIN = 'Você pintou este bloco em Criar bloco. Pegue na mochila do modo Criativo.';

/** Quantos usos de um material a ajuda cita; mais que isso vira "e outras coisas". */
const MAX_USES_LISTED = 4;

const TOOL_PURPOSE: Readonly<Record<ToolType, string>> = {
  pickaxe: 'Quebra pedra, minério e tijolos.',
  axe: 'Quebra troncos e tábuas bem rápido.',
  shovel: 'Cava terra, areia e cascalho.',
  hoe: 'Transforma grama e terra em terra arada, para plantar.',
  sword: 'Defende você dos inimigos da noite.',
  shears: 'Tira a lã da ovelha e pega folhas inteiras.',
};

/** O nome de cada figura em português: o bloco usa o nome do Endless Music, e a ajuda ensina o nosso. */
const NOTE_DURATION_NAMES: Readonly<Record<NoteDuration, string>> = {
  eighth: 'colcheia',
  quarter: 'semínima',
  half: 'mínima',
  'dotted-half': 'mínima pontuada',
  whole: 'semibreve',
  'dotted-whole': 'semibreve pontuada',
};

const NOTE_LETTER_NAMES: Readonly<Record<NoteLetter, string>> = { c: 'dó', d: 'ré', e: 'mi', f: 'fá', g: 'sol', a: 'lá', b: 'si' };

const NOTE_ACCIDENTAL_NAMES: Readonly<Record<NoteAccidental, string>> = { sharp: 'sustenido', flat: 'bemol' };

const STATION_NAMES: Readonly<Record<CraftingStation, string>> = {
  hand: 'Mochila',
  workbench: 'Mesa de trabalho',
};

export interface RecipeHelp {
  readonly id: string;
  readonly output: ItemAmount;
  readonly ingredients: readonly ItemAmount[];
  readonly station: string;
}

export interface SmeltingHelp {
  readonly id: string;
  readonly input: string;
  readonly output: ItemAmount;
  readonly seconds: number;
}

export interface ItemHelp {
  readonly id: string;
  readonly name: string;
  /** Para que serve, em uma ou duas frases. */
  readonly use: string;
  /** Como conseguir; vazio quando o item só vem da mochila inicial. */
  readonly obtain: string;
}

export function recipeHelp(catalog: CraftCatalog): readonly RecipeHelp[] {
  return catalog.craftingRecipes.map((recipe) => ({
    id: recipe.id,
    output: recipe.output,
    ingredients: recipeRequirements(recipe),
    station: STATION_NAMES[recipe.station],
  }));
}

export function smeltingHelp(catalog: CraftCatalog): readonly SmeltingHelp[] {
  return catalog.content.recipes.smelting.map((recipe) => ({
    id: recipe.id,
    input: recipe.input,
    output: recipe.output,
    seconds: Math.round(recipe.timeMs / 1000),
  }));
}

export function itemHelp(catalog: CraftCatalog): readonly ItemHelp[] {
  return catalog.items.map((item) => ({ id: item.id, name: item.name, use: describeUse(item, catalog), obtain: describeObtain(item, catalog) }));
}

function describeUse(item: ItemDefinition, catalog: CraftCatalog): string {
  const sentences = [kindSentence(item, catalog), ...creatureUses(item, catalog)];
  const smelting = catalog.smeltingFor(item.id);
  const usedIn = catalog.craftingRecipes
    .filter((recipe) => recipe.output.item !== item.id && recipeRequirements(recipe).some((entry) => entry.item === item.id))
    .map((recipe) => catalog.item(recipe.output.item).name.toLowerCase());
  const uniqueUses = [...new Set(usedIn)];

  if (smelting) {
    sentences.push(`Na fornalha, vira ${catalog.item(smelting.output.item).name.toLowerCase()}.`);
  }

  if (catalog.fuelFor(item.id)) {
    sentences.push('Serve de combustível na fornalha.');
  }

  if (uniqueUses.length > 0) {
    const listed = uniqueUses.slice(0, MAX_USES_LISTED);
    const extra = uniqueUses.length > MAX_USES_LISTED ? [...listed, 'outras coisas'] : listed;

    sentences.push(`Serve para fazer ${LIST.format(extra)}.`);
  }

  return sentences.filter((sentence) => sentence.length > 0).join(' ');
}

function kindSentence(item: ItemDefinition, catalog: CraftCatalog): string {
  if (item.heal !== null) {
    const leftover = item.leftover ? ` Depois, sobra ${catalog.item(item.leftover).name.toLowerCase()}.` : '';

    return `Comida: recupera ${item.heal} ${item.heal === 1 ? 'coração' : 'corações'}.${leftover}`;
  }

  if (item.ranged) {
    return `Atira de longe. Precisa de ${catalog.item(item.ranged.ammo).name.toLowerCase()} na mochila.`;
  }

  if (item.tool) {
    return `${TOOL_PURPOSE[item.tool.type]}${usesSentence(item)}`;
  }

  if (item.bucket?.collects) {
    return `Pega ${catalog.block(item.bucket.collects).name.toLowerCase()} parada do lago ou do riacho.`;
  }

  if (item.bucket?.places) {
    return `Despeja ${catalog.block(item.bucket.places).name.toLowerCase()} onde você quiser.`;
  }

  if (item.vehicle) {
    return 'Use em cima de um trilho para passear. Pule para descer.';
  }

  if (item.summons) {
    return catalog.creature(item.summons).temperament === 'guardian'
      ? 'Use no chão para chamar um amigo que enfrenta os monstros com você.'
      : `Use no chão no modo Criativo: ${catalog.creature(item.summons).name} chega mansinho para brincar.`;
  }

  if (item.plants) {
    const crop = catalog.crop(item.plants);
    const soils = ALTERNATIVES.format(crop.soil.map((soil) => catalog.block(soil).name.toLowerCase()));

    return `Planta ${crop.name.toLowerCase()}: use em ${soils}.`;
  }

  if (item.places) {
    return blockSentence(item.places, catalog);
  }

  const lights = igniterSentences(item, catalog);

  if (lights.length > 0) {
    return `${lights.join(' ')}${usesSentence(item)}`;
  }

  return item.kind === 'ammo' ? 'Munição do arco.' : 'Material para fabricar.';
}

/** "Acende o pavio de TNT.", "Acende o Portal do Nether numa moldura de obsidiana.": o que o item acende, direto do conteúdo. */
function igniterSentences(item: ItemDefinition, catalog: CraftCatalog): readonly string[] {
  const blocks = catalog.content.blocks;
  const fuses = blocks.filter((block) => block.explosive?.igniters.includes(item.id)).map((block) => block.name);
  const portals = blocks.flatMap((block) =>
    block.portal?.igniters.includes(item.id) ? [`Acende o ${block.name} numa moldura de ${catalog.block(block.portal.frame).name.toLowerCase()}.`] : [],
  );

  return [...(fuses.length > 0 ? [`Acende o pavio de ${LIST.format(fuses)}.`] : []), ...portals];
}

/** " Aguenta 64 usos.", com o espaço da frase anterior; vazio para o que não gasta. */
function usesSentence(item: ItemDefinition): string {
  return item.durability ? ` Aguenta ${item.durability} usos.` : '';
}

/** "Use em ovelha para ganhar lã": o que o item faz nos bichos, direto das interações do conteúdo. */
function creatureUses(item: ItemDefinition, catalog: CraftCatalog): readonly string[] {
  return catalog.creatures.flatMap((creature) =>
    creature.interactions
      .filter((interaction) => interaction.item === item.id)
      .map((interaction) => `Use em ${creature.name.toLowerCase()} para ganhar ${gainsOf(interaction, catalog)}.`),
  );
}

function gainsOf(interaction: CreatureInteraction, catalog: CraftCatalog): string {
  if (interaction.convertsItemTo) {
    return catalog.item(interaction.convertsItemTo).name.toLowerCase();
  }

  const loot = interaction.loot ? catalog.lootTable(interaction.loot).entries : [];

  return LIST.format(loot.map((entry) => catalog.item(entry.item).name.toLowerCase()));
}

/** "mínima de fá sustenido alto": a figura e a nota, como se fala na aula de música. */
function musicNoteName(note: MusicNote): string {
  const accidental = note.accidental ? ` ${NOTE_ACCIDENTAL_NAMES[note.accidental]}` : '';
  const octave = note.isHigh ? ' alto' : '';

  return `${NOTE_DURATION_NAMES[note.duration]} de ${NOTE_LETTER_NAMES[note.letter]}${accidental}${octave}`;
}

function blockSentence(blockId: string, catalog: CraftCatalog): string {
  const block = catalog.block(blockId);

  if (isCustomBlockId(block.id)) {
    return block.piston
      ? 'Pistão que você pintou: ligue a alavanca e o braço sobe; desligue e ele desce, puxando o bloco de slime. Para mudar o desenho, volte em Criar bloco.'
      : 'Bloco que você pintou: coloque no mundo para enfeitar e construir. Para mudar o desenho, volte em Criar bloco.';
  }

  if (block.piston) {
    return 'Coloque encostado na linha ou na alavanca. Ligada, o braço sobe e empurra o bloco de cima; desligada, ele desce e puxa de volta o bloco de slime.';
  }

  if (catalog.content.blocks.some((other) => other.piston?.pulls.includes(block.id))) {
    return 'Bloco grudento: em cima de um pistão, ele sobe e desce junto com o braço quando você liga e desliga a alavanca.';
  }

  switch (block.interaction) {
    case 'workbench':
      return 'Coloque no chão e use para abrir a grade grande de fabricar.';
    case 'furnace':
      return 'Coloque no chão e use para assar e derreter coisas.';
    case 'chest':
      return 'Coloque no chão e use para guardar até 27 coisas.';
    case 'bed':
      return 'Use de dia para virar a sua casa; use de noite para dormir até de manhã.';
    default:
      break;
  }

  if (block.circuit?.role === 'source' && block.toggleInto === null) {
    return 'Está sempre ligado: encostado na linha, numa porta, numa lâmpada ou numa TNT, dá o comando sem precisar de alavanca.';
  }

  if (block.circuit?.role === 'source') {
    return 'Coloque no chão e use para ligar e desligar. Ligada, ela abre a porta e acende a TNT encostadas nela ou na linha.';
  }

  if (block.circuit?.role === 'wire') {
    return 'Coloque no chão ou na parede, em fila, da alavanca até uma porta, uma lâmpada ou uma TNT. A linha leva o comando e fica amarela quando está ligada.';
  }

  if (block.circuit?.role === 'receiver' && block.toggleInto === null) {
    return 'Coloque encostada na linha ou na alavanca: quando o comando chega, ela acende e ilumina a noite.';
  }

  if (block.light > 0) {
    return 'Ilumina a noite e espanta os inimigos.';
  }

  if (block.shape === 'half') {
    return 'Meio bloco: coloque para fazer degraus baixinhos; dois, um em cima do outro, fecham um bloco inteiro.';
  }

  if (block.shape === 'chair') {
    return 'Cadeira para enfeitar a casa: o encosto fica virado para o norte, e dá para subir no assento.';
  }

  if (block.textures.side.detail === 'letter') {
    return 'Bloco com letra: coloque um do lado do outro para escrever palavras, como o seu nome.';
  }

  if (block.textures.side.detail === 'figure') {
    return 'Personagem da Maze Maker: coloque no mundo para enfeitar e montar a turma toda.';
  }

  const note = blockMusicNote(block);

  if (note) {
    return `Nota musical: ${musicNoteName(note)}. Toca quando é colocada e quando você usa o bloco sem um bloco na mão.`;
  }

  if (block.shape === 'carpet') {
    return 'Enfeita o chão: coloque em cima de um bloco firme e ande por cima.';
  }

  if (block.explosive) {
    const igniters = ALTERNATIVES.format(block.explosive.igniters.map((igniter) => catalog.item(igniter).name.toLowerCase()));

    return `Coloque no chão e, para acender, use nela o item ${igniters}. Depois, corra para longe!`;
  }

  if (block.hardness === null) {
    return 'Nada quebra este bloco: nem picareta, nem TNT. Só no modo Criativo dá para tirar o que você colocou.';
  }

  if (block.blastResistant) {
    return 'Bloco para construir que aguenta explosão.';
  }

  return block.toggleInto ? 'Coloque e use para abrir e fechar.' : 'Bloco para construir.';
}

/** De onde o item vem: receita, fornalha, blocos, plantações e bichos. */
function describeObtain(item: ItemDefinition, catalog: CraftCatalog): string {
  if (isCustomBlockId(item.id)) {
    return CUSTOM_BLOCK_OBTAIN;
  }

  const { content } = catalog;
  const tables = new Set(content.lootTables.filter((table) => table.entries.some((entry) => entry.item === item.id)).map((table) => table.id));
  const ways: string[] = [];

  if (catalog.craftingRecipes.some((recipe) => recipe.output.item === item.id)) {
    ways.push('fabricando (veja as Receitas)');
  }

  const smelted = content.recipes.smelting.filter((recipe) => recipe.output.item === item.id);

  if (smelted.length > 0) {
    ways.push(`assando ${ALTERNATIVES.format(smelted.map((recipe) => catalog.item(recipe.input).name.toLowerCase()))} na fornalha`);
  }

  const blocks = content.blocks.filter((block) => block.drops !== null && tables.has(block.drops));

  if (blocks.length > 0) {
    ways.push(`quebrando ${ALTERNATIVES.format([...new Set(blocks.map((block) => block.name.toLowerCase()))])}`);
  }

  // A tesoura colhe o próprio bloco (folhas, lã), como em `BlockActions.dropFrom`.
  const sheared = content.blocks.filter((block) => block.tool === 'shears' && block.id === item.places && !blocks.includes(block));

  if (sheared.length > 0) {
    ways.push(`quebrando ${ALTERNATIVES.format(sheared.map((block) => block.name.toLowerCase()))} com a tesoura`);
  }

  const crops = content.crops.filter((crop) => crop.mature.type === 'harvest' && tables.has(crop.mature.loot));

  if (crops.length > 0) {
    ways.push(`colhendo ${ALTERNATIVES.format(crops.map((crop) => crop.name.toLowerCase()))}`);
  }

  const creatures = content.creatures.filter(
    (creature) =>
      (creature.drops !== null && tables.has(creature.drops)) ||
      creature.interactions.some((interaction) => (interaction.loot !== null && tables.has(interaction.loot)) || interaction.convertsItemTo === item.id) ||
      creature.lays?.item === item.id,
  );

  if (creatures.length > 0) {
    ways.push(`com ${ALTERNATIVES.format(creatures.map((creature) => creature.name.toLowerCase()))}`);
  }

  const buckets = catalog.items.filter((bucket) => bucket.bucket?.collects && bucket.bucket.becomes === item.id);

  if (buckets.length > 0) {
    ways.push(`usando ${ALTERNATIVES.format(buckets.map((bucket) => bucket.name.toLowerCase()))} na água parada`);
  }

  return ways.length > 0 ? `Consiga ${ALTERNATIVES.format(ways)}.` : CREATIVE_ONLY_OBTAIN;
}
