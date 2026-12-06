import {
  BLOCK_INTERACTIONS,
  BLOCK_SHAPES,
  type BlockDefinition,
  type BlockFaces,
  CIRCUIT_ROLES,
  type CircuitPart,
  CONTENT_SCHEMA_VERSION,
  type ExplosionSpec,
  type ExplosiveBlock,
  isMazeFigure,
  MAZE_FIGURES,
  NOTE_DURATIONS,
  parseMusicNote,
  type PistonPart,
  type PortalBlock,
  TEXTURE_DETAILS,
  TEXTURE_PATTERNS,
  type TextureDetail,
  type TextureSpec,
  TOOL_TYPES,
  WALL_SIDES,
  type WallSide,
} from '../../models/content.model';
import { colorList, ensureUniqueIds, JsonReader, type JsonObjectReader, optionalId, readSchemaVersion } from '../json-reader';

/** Maior nível de ferramenta que existe (diamante). */
export const MAX_TOOL_TIER = 5;

const MAX_LIGHT = 15;

/** Pavio curto demais não dá tempo de correr; longo demais, a criança esquece que acendeu. */
const MIN_FUSE_MS = 500;
const MAX_FUSE_MS = 10_000;

/** A bomba nuclear: o raio dela abre uma cratera de mais da metade do mundo, e ainda sobra borda. */
const MAX_BLAST_RADIUS = 30;

/** Até três algarismos cabem na faixa da TNT: "500". */
const BAND_LABEL = /^\d{1,3}$/;

/** Uma letra maiúscula só, grande, ocupando o bloco do alfabeto. */
const LETTER_LABEL = /^[A-Z]$/;

/** O padrão `pixels` traz uma cor para cada pixel da face de 16 × 16. */
const PIXEL_TEXTURE_COLORS = 16 * 16;

/** Detalhes que não têm o que pintar sem o `label`, e o que falta em cada um. */
const REQUIRED_LABELS: Readonly<Partial<Record<TextureDetail, string>>> = {
  letter: 'a letra',
  figure: 'o personagem',
  note: 'a nota',
};

export function parseBlocks(value: unknown): readonly BlockDefinition[] {
  const root = JsonReader.root('blocks', value).object();

  readSchemaVersion(root, CONTENT_SCHEMA_VERSION);

  const blocks = root.field('blocks').array({ minLength: 1 }).map((entry) => parseBlock(entry.object()));

  ensureUniqueIds('blocks', 'Bloco', blocks.map((block) => block.id));

  return blocks;
}

function parseBlock(block: JsonObjectReader): BlockDefinition {
  const hardness = block.optionalField('hardness')?.number({ min: 0, max: 60 }) ?? null;
  const explosive = block.optionalField('explosive')?.object() ?? null;
  const portal = block.optionalField('portal')?.object() ?? null;
  const circuit = block.optionalField('circuit')?.object() ?? null;
  const piston = block.optionalField('piston')?.object() ?? null;
  const wallVariants = block.optionalField('wallVariants')?.object() ?? null;

  return {
    id: block.field('id').id(),
    name: block.field('name').string(),
    shape: block.field('shape').oneOf(BLOCK_SHAPES),
    solid: block.field('solid').boolean(),
    transparent: block.field('transparent').boolean(),
    hardness,
    tool: block.optionalField('tool')?.oneOf(TOOL_TYPES) ?? null,
    minTier: block.optionalField('minTier')?.number({ integer: true, min: 0, max: MAX_TOOL_TIER }) ?? 0,
    drops: optionalId(block, 'drops'),
    light: block.optionalField('light')?.number({ integer: true, min: 0, max: MAX_LIGHT }) ?? 0,
    collisionHeight: block.optionalField('collisionHeight')?.number({ min: 0.1, max: 1.5 }) ?? 1,
    replaceable: block.optionalField('replaceable')?.boolean() ?? false,
    pairsVertically: block.optionalField('pairsVertically')?.boolean() ?? false,
    toggleInto: optionalId(block, 'toggleInto'),
    interaction: block.optionalField('interaction')?.oneOf(BLOCK_INTERACTIONS) ?? null,
    blastResistant: block.optionalField('blastResistant')?.boolean() ?? false,
    explosive: explosive ? parseExplosive(explosive) : null,
    portal: portal ? parsePortal(portal) : null,
    circuit: circuit ? parseCircuit(circuit) : null,
    piston: piston ? parsePiston(piston) : null,
    stacksInto: optionalId(block, 'stacksInto'),
    attachedTo: block.optionalField('attachedTo')?.oneOf(WALL_SIDES) ?? null,
    wallVariants: wallVariants ? parseWallVariants(wallVariants) : null,
    mapColor: block.field('mapColor').color(),
    textures: parseFaces(block.field('textures').object()),
  };
}

function parseExplosive(explosive: JsonObjectReader): ExplosiveBlock {
  return { ...parseExplosion(explosive), igniters: parseIgniters(explosive) };
}

function parsePortal(portal: JsonObjectReader): PortalBlock {
  return { frame: portal.field('frame').id(), igniters: parseIgniters(portal) };
}

/** A linha e a porta precisam do outro jeito para trocar; a alavanca não, quem a troca é o herói. */
function parseCircuit(circuit: JsonObjectReader): CircuitPart {
  const role = circuit.field('role').oneOf(CIRCUIT_ROLES);
  const switchesInto = optionalId(circuit, 'switchesInto');

  if ((role === 'source') !== (switchesInto === null)) {
    circuit.fail(role === 'source' ? 'a alavanca não tem "switchesInto": quem a troca é o "toggleInto"' : 'falta "switchesInto"');
  }

  return { role, powered: circuit.field('powered').boolean(), switchesInto };
}

/** O braço é obrigatório; sem `pulls`, o pistão só empurra e não puxa nada de volta. */
function parsePiston(piston: JsonObjectReader): PistonPart {
  return {
    head: piston.field('head').id(),
    pulls: piston.optionalField('pulls')?.array().map((pulled) => pulled.id()) ?? [],
  };
}

/** Um bloco para cada parede: sem um dos lados, a peça não poderia ser colada naquela parede. */
function parseWallVariants(variants: JsonObjectReader): Readonly<Record<WallSide, string>> {
  return {
    north: variants.field('north').id(),
    east: variants.field('east').id(),
    south: variants.field('south').id(),
    west: variants.field('west').id(),
  };
}

/** Os itens que acendem: a TNT e o portal pedem pelo menos um, para não ficarem impossíveis de acender. */
function parseIgniters(owner: JsonObjectReader): readonly string[] {
  return owner.field('igniters').array({ minLength: 1 }).map((igniter) => igniter.id());
}

/** O estouro da TNT e do creeper: o mesmo formato nos dois arquivos. */
export function parseExplosion(explosion: JsonObjectReader): ExplosionSpec {
  return {
    fuseMs: explosion.field('fuseMs').number({ integer: true, min: MIN_FUSE_MS, max: MAX_FUSE_MS }),
    radius: explosion.field('radius').number({ min: 1, max: MAX_BLAST_RADIUS }),
    damage: explosion.field('damage').number({ integer: true, min: 1, max: 10 }),
    breaksBlocks: explosion.optionalField('breaksBlocks')?.boolean() ?? false,
  };
}

/**
 * Faces do bloco.
 *
 * `all` vale para as seis faces; `top`, `side` e `bottom` trocam só a sua.
 * É o que deixa a grama ter topo verde e lado de terra sem repetir a terra três vezes.
 */
function parseFaces(textures: JsonObjectReader): BlockFaces {
  const all = textures.optionalField('all');
  const fallback = all ? parseTexture(all.object()) : null;
  const face = (name: 'top' | 'side' | 'bottom'): TextureSpec => {
    const own = textures.optionalField(name);

    if (own) {
      return parseTexture(own.object());
    }

    return fallback ?? textures.fail(`falta "all" ou "${name}"`);
  };

  return { top: face('top'), side: face('side'), bottom: face('bottom') };
}

export function parseTexture(texture: JsonObjectReader): TextureSpec {
  const detail = texture.optionalField('detail')?.oneOf(TEXTURE_DETAILS) ?? null;
  const pattern = texture.field('pattern').oneOf(TEXTURE_PATTERNS);
  const colors = colorList(texture.field('colors'));

  // Com menos cores, o desenho pixel por pixel ficaria com um buraco; com mais, sobraria cor sem lugar.
  if (pattern === 'pixels' && colors.length !== PIXEL_TEXTURE_COLORS) {
    texture.fail(`o padrão "pixels" precisa de ${PIXEL_TEXTURE_COLORS} cores, uma por pixel`);
  }

  return { pattern, colors, detail, label: parseLabel(texture, detail) };
}

/**
 * O texto só tem onde ser pintado em quatro detalhes: o número na faixa da
 * TNT, a letra do bloco do alfabeto, o personagem da Maze Maker e a nota
 * musical. Sem a letra, o personagem ou a nota, o bloco não teria o que mostrar.
 */
function parseLabel(texture: JsonObjectReader, detail: TextureDetail | null): string | null {
  const label = texture.optionalField('label');
  const missing = detail === null ? undefined : REQUIRED_LABELS[detail];

  if (missing && !label) {
    return texture.fail(`o "detail" "${detail}" precisa do "label" com ${missing}`);
  }

  if (!label) {
    return null;
  }

  const text = label.string();

  if (detail === 'band') {
    return BAND_LABEL.test(text) ? text : label.fail('use de 1 a 3 algarismos, como "500"');
  }

  if (detail === 'letter') {
    return LETTER_LABEL.test(text) ? text : label.fail('use uma letra maiúscula, de "A" a "Z"');
  }

  if (detail === 'figure') {
    return isMazeFigure(text) ? text : label.fail(`use um destes personagens: ${MAZE_FIGURES.join(', ')}`);
  }

  if (detail === 'note') {
    return parseMusicNote(text) ? text : label.fail(`use a figura (${NOTE_DURATIONS.join(', ')}) e a nota, de "a" a "g", como "quarter-c", "half-f-sharp" ou "eighth-f-high"`);
  }

  return texture.fail('"label" só vale com o "detail" "band", "letter", "figure" ou "note"');
}
