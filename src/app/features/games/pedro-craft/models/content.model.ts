import type { HeroId } from '../../pedro-maker/models/progress.model';

/**
 * Conteúdo do PedroCraft: tudo o que o jogo sabe sobre blocos, itens,
 * receitas, criaturas, plantações, o mundo, os drops e as missões.
 *
 * Estes tipos são o espelho dos JSON de `public/data/pedro-craft/` depois de
 * validados. O código de jogo só enxerga esta forma — nunca o JSON cru — e
 * referências entre arquivos são sempre ids de texto, nunca posições em lista.
 */

/** Versão dos arquivos de conteúdo que este código entende. */
export const CONTENT_SCHEMA_VERSION = 1;

export const CONTENT_FILES = [
  'blocks',
  'items',
  'recipes',
  'creatures',
  'crops',
  'world',
  'loot-tables',
  'goals',
] as const;

export type ContentFile = (typeof CONTENT_FILES)[number];

/* Texturas ------------------------------------------------------------------------ */

export const TEXTURE_PATTERNS = [
  'speckle',
  'cobble',
  'grass-side',
  'planks',
  'log-side',
  'log-top',
  'leaves',
  'ore',
  'bricks',
  'glass',
  'farmland',
  'water',
  'plant',
  'crop',
  'torch',
  'panel',
  'rail',
  'portal',
  'wire',
  'pixels',
] as const;

export type TexturePattern = (typeof TEXTURE_PATTERNS)[number];

/** Variações de um padrão: o desenho do meio de um painel, o tipo de planta. */
export const TEXTURE_DETAILS = [
  'sapling',
  'flower',
  'grass',
  'grid',
  'oven',
  'latch',
  'pillow',
  'door',
  'door-open',
  'plain',
  'band',
  'lever',
  'radiation',
  'letter',
  'figure',
  'note',
  'dots',
] as const;

export type TextureDetail = (typeof TEXTURE_DETAILS)[number];

/**
 * Receita de uma face de bloco: um padrão de pixels e as cores dele.
 *
 * É dado, e não desenho: um bloco novo pode nascer só no JSON, combinando um
 * padrão que o jogo já sabe pintar com cores novas. O padrão `pixels` é o
 * desenho pronto, pixel por pixel: os blocos pintados em "Criar bloco".
 */
export interface TextureSpec {
  readonly pattern: TexturePattern;
  /** Pelo menos uma cor; o que cada posição significa depende do padrão. */
  readonly colors: readonly string[];
  readonly detail: TextureDetail | null;
  /**
   * Texto pintado no bloco: o número da faixa (`band`), a força da TNT gigante,
   * a letra grande (`letter`) dos blocos do alfabeto, qual personagem da
   * Maze Maker (`figure`) aparece no bloco ou qual nota musical (`note`) o
   * bloco mostra e toca, como `dotted-half-f-sharp`.
   */
  readonly label: string | null;
}

/**
 * Os personagens da Maze Maker, desenhados pelo Pedro: cada um vira o desenho
 * (`figure`) de um bloco. O nome aqui é a forma do desenho, que não muda; o
 * nome que a criança lê fica no JSON do bloco.
 */
export const MAZE_FIGURES = [
  'half-heart',
  'blue-triangle',
  'sky-triangle',
  'yellow-nose-square',
  'green-nose-square',
  'yellow-triangle',
  'heart',
  'pink-triangle',
] as const;

export type MazeFigure = (typeof MAZE_FIGURES)[number];

export function isMazeFigure(value: string): value is MazeFigure {
  return (MAZE_FIGURES as readonly string[]).includes(value);
}

/**
 * As figuras dos blocos de nota, da mais curta à mais longa, como no quadro
 * "As Notas" do Pedro (Endless Music): colcheia, semínima, mínima, mínima
 * pontuada, semibreve e semibreve pontuada.
 */
export const NOTE_DURATIONS = ['eighth', 'quarter', 'half', 'dotted-half', 'whole', 'dotted-whole'] as const;

export type NoteDuration = (typeof NOTE_DURATIONS)[number];

/** Dó, ré, mi, fá, sol, lá e si, na notação em letras. */
export const NOTE_LETTERS = ['c', 'd', 'e', 'f', 'g', 'a', 'b'] as const;

export type NoteLetter = (typeof NOTE_LETTERS)[number];

/** Sustenido sobe meio tom; bemol desce meio tom. Sem acidente, a nota é natural. */
export const NOTE_ACCIDENTALS = ['sharp', 'flat'] as const;

export type NoteAccidental = (typeof NOTE_ACCIDENTALS)[number];

/**
 * A nota de um bloco de nota (`note`): a figura diz quanto dura; a letra, o
 * acidente e a oitava dizem a altura. A nota "alta" (`isHigh`) fica uma
 * oitava acima, como o fá alto do quadro do Pedro.
 */
export interface MusicNote {
  readonly duration: NoteDuration;
  readonly letter: NoteLetter;
  readonly accidental: NoteAccidental | null;
  readonly isHigh: boolean;
}

const MUSIC_NOTE_LABEL = new RegExp(
  `^(${NOTE_DURATIONS.join('|')})-([${NOTE_LETTERS.join('')}])(?:-(${NOTE_ACCIDENTALS.join('|')}))?(-high)?$`,
);

/**
 * Lê o `label` de um bloco de nota: `<figura>-<letra>`, com `-sharp` ou
 * `-flat` e depois `-high` quando houver, como `half-f-sharp-high`; `null`
 * se não for nota.
 */
export function parseMusicNote(label: string): MusicNote | null {
  const [, duration, letter, accidental, high] = MUSIC_NOTE_LABEL.exec(label) ?? [];

  if (!isOneOf(NOTE_DURATIONS, duration) || !isOneOf(NOTE_LETTERS, letter)) {
    return null;
  }

  const isHigh = high !== undefined;

  if (accidental === undefined) {
    return { duration, letter, accidental: null, isHigh };
  }

  return isOneOf(NOTE_ACCIDENTALS, accidental) ? { duration, letter, accidental, isHigh } : null;
}

function isOneOf<T extends string>(values: readonly T[], value: string | undefined): value is T {
  return value !== undefined && (values as readonly string[]).includes(value);
}

/* Blocos ---------------------------------------------------------------------------- */

/**
 * `rail` é o trilho: chato no chão, liga-se sozinho aos trilhos vizinhos e leva o trem.
 * `carpet` é o tapete: uma lâmina fininha deitada no chão, que se atravessa andando.
 * `half` é o meio bloco: a metade de baixo de um bloco, firme para pisar e
 * construir degraus de meia altura.
 * `wire` é a linha do circuito: deitada no chão, liga-se sozinha às vizinhas
 * como o trilho e leva o comando da alavanca; com `attachedTo`, fica colada
 * na parede.
 * `chair` é a cadeira: quatro pernas, o assento e o encosto virado para o norte.
 */
export const BLOCK_SHAPES = ['cube', 'cross', 'liquid', 'torch', 'fence', 'slab', 'rail', 'carpet', 'half', 'wire', 'chair'] as const;

export type BlockShape = (typeof BLOCK_SHAPES)[number];

/** Altura do assento da cadeira: a colisão para nela, e dá para subir e ficar em pé no assento. */
export const CHAIR_SEAT_HEIGHT = 9 / 16;

export const TOOL_TYPES = ['pickaxe', 'axe', 'shovel', 'hoe', 'sword', 'shears'] as const;

export type ToolType = (typeof TOOL_TYPES)[number];

export const BLOCK_INTERACTIONS = ['workbench', 'furnace', 'chest', 'bed'] as const;

export type BlockInteraction = (typeof BLOCK_INTERACTIONS)[number];

export interface BlockFaces {
  readonly top: TextureSpec;
  readonly side: TextureSpec;
  readonly bottom: TextureSpec;
}

/**
 * Um estouro: a TNT acesa e o creeper que chegou perto demais.
 *
 * O dano cai do centro para a beirada, e a beirada ainda tira um coração.
 */
export interface ExplosionSpec {
  /** Espera entre acender e estourar: o tempo de a criança sair de perto. */
  readonly fuseMs: number;
  /** Até onde a explosão alcança, em blocos. */
  readonly radius: number;
  /** Corações tirados bem no centro. */
  readonly damage: number;
  /** Abre buraco no mundo (a TNT). Sem isto, só empurra e machuca (o creeper não desmancha construções). */
  readonly breaksBlocks: boolean;
}

/** Bloco que estoura (a TNT): só acende com um dos itens certos na mão, para não estourar sem querer. */
export interface ExplosiveBlock extends ExplosionSpec {
  /** Itens que acendem (a tocha e o isqueiro); um item que gasta perde um uso a cada pavio aceso. */
  readonly igniters: readonly string[];
}

/**
 * O portal: acende ao usar um dos `igniters` numa moldura em pé de `frame`
 * com o vão vazio, e leva o herói até outro portal igual.
 */
export interface PortalBlock {
  readonly frame: string;
  readonly igniters: readonly string[];
}

/**
 * O papel do bloco num circuito: `source` dá o comando quando está ligada (a
 * alavanca, que o herói liga e desliga, e a redstone, sempre ligada); `wire`
 * leva o comando adiante (a linha); `receiver` muda de jeito quando o comando
 * chega (a porta abre).
 * A TNT não precisa de papel: comando ligado encostado nela acende o pavio.
 */
export const CIRCUIT_ROLES = ['source', 'wire', 'receiver'] as const;

export type CircuitRole = (typeof CIRCUIT_ROLES)[number];

export interface CircuitPart {
  readonly role: CircuitRole;
  /** Este é o jeito ligado do bloco (alavanca para cima, linha acesa, porta aberta). */
  readonly powered: boolean;
  /**
   * O mesmo bloco no outro jeito, para onde o circuito o troca (linha apagada ↔
   * acesa, porta fechada ↔ aberta); `null` nas fontes: a alavanca só o herói
   * troca, e a redstone nunca desliga.
   */
  readonly switchesInto: string | null;
}

/**
 * O pistão: uma peça de circuito que recebe o comando (`receiver`) e tem
 * dois jeitos, recolhido e esticado.
 *
 * Ligado, estica o braço uma casa para cima e empurra o bloco que estiver ali.
 * Desligado, recolhe o braço e puxa de volta o bloco grudento (`pulls`, o
 * bloco de slime) que estiver encostado na ponta dele.
 */
export interface PistonPart {
  /** O braço esticado, na célula de cima: some quando o pistão recolhe. */
  readonly head: string;
  /** Blocos que grudam na ponta do braço e voltam com ele. */
  readonly pulls: readonly string[];
}

/**
 * O lado da célula onde fica a parede em que a peça está colada: `north` é o
 * vizinho em z − 1, `south` em z + 1, `east` em x + 1 e `west` em x − 1.
 */
export const WALL_SIDES = ['north', 'east', 'south', 'west'] as const;

export type WallSide = (typeof WALL_SIDES)[number];

export interface BlockDefinition {
  readonly id: string;
  readonly name: string;
  readonly shape: BlockShape;
  /** Sólido: o herói e as criaturas não atravessam. */
  readonly solid: boolean;
  /** Tem partes vazadas (folhas, vidro, plantas): é desenhado depois e não esconde vizinhos. */
  readonly transparent: boolean;
  /** Segundos para quebrar com a mão; `null` quando o bloco não quebra (rocha-mãe, água). */
  readonly hardness: number | null;
  /** Ferramenta que acelera a quebra; `null` quando nenhuma ajuda. */
  readonly tool: ToolType | null;
  /** Nível mínimo de ferramenta para o bloco dar item; 0 dispensa ferramenta. */
  readonly minTier: number;
  /** Tabela de drop ao quebrar; `null` quando não dá nada. */
  readonly drops: string | null;
  /** Brilho emitido, de 0 a 15. */
  readonly light: number;
  /** Altura da caixa de colisão, em blocos: a cerca passa de 1 para ninguém pular. */
  readonly collisionHeight: number;
  /** Pode ser ocupado por outro bloco colocado em cima (capim, água). */
  readonly replaceable: boolean;
  /** Ocupa duas células na vertical (a porta): colocar, quebrar e abrir vale para as duas. */
  readonly pairsVertically: boolean;
  /** Bloco que este vira ao ser usado (porta fechada ↔ aberta). */
  readonly toggleInto: string | null;
  readonly interaction: BlockInteraction | null;
  /** Aguenta explosão sem quebrar (a obsidiana). */
  readonly blastResistant: boolean;
  /** Estoura depois de aceso; `null` nos blocos comuns. */
  readonly explosive: ExplosiveBlock | null;
  /** Bloco que enche o vão da moldura acesa; `null` nos blocos comuns. */
  readonly portal: PortalBlock | null;
  /** Peça de circuito (alavanca, linha, porta); `null` para o que não liga em nada. */
  readonly circuit: CircuitPart | null;
  /** O pistão, nos dois jeitos dele; `null` para o resto. */
  readonly piston: PistonPart | null;
  /** Meio bloco colocado em cima de outro igual: os dois viram este bloco inteiro; `null` para o resto. */
  readonly stacksInto: string | null;
  /** A peça está colada na parede deste lado da célula, e não deitada no chão; `null` para o resto. */
  readonly attachedTo: WallSide | null;
  /**
   * O mesmo bloco colado em cada parede: mirando o lado de um bloco, coloca-se
   * este em vez do bloco do chão; `null` para o que só vai no chão.
   */
  readonly wallVariants: Readonly<Record<WallSide, string>> | null;
  /** Cor no mapa visto de cima, usado na miniatura do mundo. */
  readonly mapColor: string;
  readonly textures: BlockFaces;
}

/* Itens ------------------------------------------------------------------------------- */

/**
 * `armor` protege da mochila mesmo, gastando um uso por golpe; `shield` na mão
 * segura as flechas; `vehicle` é usado num trilho para passear (o trem);
 * `summon` é usado no chão para chamar um amigo (o golem de ferro).
 */
export const ITEM_KINDS = [
  'block',
  'tool',
  'weapon',
  'food',
  'material',
  'seed',
  'bucket',
  'ammo',
  'armor',
  'shield',
  'vehicle',
  'summon',
] as const;

export type ItemKind = (typeof ITEM_KINDS)[number];

export const ICON_SHAPES = [
  'pickaxe',
  'axe',
  'shovel',
  'hoe',
  'sword',
  'bow',
  'arrow',
  'bucket',
  'shears',
  'apple',
  'bread',
  'carrot',
  'wheat',
  'seeds',
  'stick',
  'lump',
  'ingot',
  'egg',
  'fried-egg',
  'feather',
  'string',
  'potato',
  'beetroot',
  'bowl',
  'pumpkin',
  'pie',
  'melon-slice',
  'cake',
  'bone',
  'powder',
  'cane',
  'armor',
  'shield',
  'crown',
  'gem',
  'train',
  'golem',
  'flint',
  'flint-and-steel',
  'hamburger',
  'chair',
  'fries',
  'blob',
] as const;

export type IconShape = (typeof ICON_SHAPES)[number];

/** Ícone de um item: o próprio bloco em miniatura, ou um desenho com cores. */
export type ItemIcon =
  | { readonly type: 'block'; readonly block: string }
  /** Retrato de um herói do Pedro Maker, o mesmo dos menus de lá. */
  | { readonly type: 'hero'; readonly hero: HeroId }
  | { readonly type: 'sprite'; readonly shape: IconShape; readonly colors: readonly string[] };

export interface ToolStats {
  readonly type: ToolType;
  /** 1 madeira, 2 pedra, 3 ferro, 4 ouro, 5 diamante. */
  readonly tier: number;
  /** Quantas vezes mais rápido que a mão nos blocos da ferramenta. */
  readonly speed: number;
}

export interface RangedStats {
  /** Item gasto a cada disparo. */
  readonly ammo: string;
  readonly damage: number;
  /** Blocos por segundo. */
  readonly speed: number;
}

export interface BucketStats {
  /** Bloco que o balde coloca ao ser esvaziado; `null` no balde vazio. */
  readonly places: string | null;
  /** Bloco que o balde vazio recolhe; `null` no balde cheio. */
  readonly collects: string | null;
  /** Item em que o balde se transforma depois de usado. */
  readonly becomes: string;
}

export interface VehicleStats {
  /** Blocos por segundo andando no trilho. */
  readonly speed: number;
}

export interface ItemDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: ItemKind;
  readonly maxStack: number;
  readonly icon: ItemIcon;
  /** Bloco colocado ao usar o item no mundo. */
  readonly places: string | null;
  /** Plantação semeada ao usar o item no solo certo. */
  readonly plants: string | null;
  readonly tool: ToolStats | null;
  /** Usos até quebrar; `null` para itens que não gastam. */
  readonly durability: number | null;
  /** Dano de um golpe com o item na mão. */
  readonly damage: number;
  readonly attackCooldownMs: number;
  readonly knockback: number;
  readonly ranged: RangedStats | null;
  /** Corações recuperados ao comer; `null` para o que não se come. */
  readonly heal: number | null;
  /** Item devolvido depois de comer (o balde do leite). */
  readonly leftover: string | null;
  readonly bucket: BucketStats | null;
  /** Estágios que o adubo faz uma planta crescer de uma vez; `null` para o que não aduba. */
  readonly fertilizer: number | null;
  /** O trem: usado num trilho, leva o herói pelos trilhos; `null` para o resto. */
  readonly vehicle: VehicleStats | null;
  /**
   * Criatura que nasce ao usar o item no chão; `null` para o resto. Fora do
   * Criativo, só um amigo (o golem de ferro) pode ser chamado.
   */
  readonly summons: string | null;
}

/* Receitas ---------------------------------------------------------------------------- */

/** Onde a receita pode ser feita: na grade 2 × 2 do inventário ou na mesa 3 × 3. */
export type CraftingStation = 'hand' | 'workbench';

export interface ItemAmount {
  readonly item: string;
  readonly count: number;
}

export interface ShapedRecipe {
  readonly id: string;
  readonly type: 'shaped';
  readonly station: CraftingStation;
  /** Linhas da grade; espaço é casa vazia. */
  readonly pattern: readonly string[];
  /** O item de cada letra do desenho. */
  readonly key: Readonly<Record<string, string>>;
  readonly output: ItemAmount;
}

export interface ShapelessRecipe {
  readonly id: string;
  readonly type: 'shapeless';
  readonly station: CraftingStation;
  readonly ingredients: readonly ItemAmount[];
  readonly output: ItemAmount;
}

export type CraftingRecipe = ShapedRecipe | ShapelessRecipe;

export interface SmeltingRecipe {
  readonly id: string;
  readonly input: string;
  readonly output: ItemAmount;
  readonly timeMs: number;
}

export interface FuelDefinition {
  readonly item: string;
  readonly burnMs: number;
}

export interface RecipeBook {
  readonly crafting: readonly CraftingRecipe[];
  readonly smelting: readonly SmeltingRecipe[];
  readonly fuels: readonly FuelDefinition[];
}

/* Criaturas --------------------------------------------------------------------------- */

export const CREATURE_BEHAVIORS = ['grazer', 'chaser', 'hopper', 'archer'] as const;

export type CreatureBehavior = (typeof CREATURE_BEHAVIORS)[number];

export const CREATURE_MODELS = [
  'chicken',
  'cow',
  'sheep',
  'slime',
  'king-slime',
  'scarecrow',
  'spider',
  'skeleton',
  'creeper',
  'iron-golem',
  'verity',
  'lovity',
  'falsity',
  'cruelty',
  'obesity',
  'squareity',
  'pointy',
  'curiosity',
  'negativity',
  'maker-hero',
] as const;

export type CreatureModel = (typeof CREATURE_MODELS)[number];

/**
 * `passive` é o animal que foge; `hostile` vai atrás do herói à noite;
 * `guardian` é o amigo que a criança chama (o golem): segue o herói e
 * enfrenta os inimigos por ele.
 */
export const TEMPERAMENTS = ['passive', 'hostile', 'guardian'] as const;

export type Temperament = (typeof TEMPERAMENTS)[number];

export type SpawnPeriod = 'day' | 'night';

export interface CreatureSpawn {
  readonly period: SpawnPeriod;
  /** Blocos de chão onde a criatura pode nascer. */
  readonly on: readonly string[];
  readonly groupMin: number;
  readonly groupMax: number;
  /** Peso no sorteio entre as criaturas do mesmo período. */
  readonly weight: number;
}

/** O que acontece ao usar um item numa criatura: tesoura na ovelha, balde na vaca. */
export interface CreatureInteraction {
  readonly item: string;
  /** Drop ganho; `null` quando o ganho é só a troca do item. */
  readonly loot: string | null;
  /** Item da mão trocado por outro (balde vazio vira balde de leite). */
  readonly convertsItemTo: string | null;
  /** Espera até poder repetir (a lã crescer de novo). */
  readonly cooldownMs: number;
}

export interface CreatureDefinition {
  readonly id: string;
  readonly name: string;
  readonly temperament: Temperament;
  readonly health: number;
  /** Blocos por segundo andando. */
  readonly speed: number;
  /** Corações tirados por ataque. */
  readonly damage: number;
  readonly attackCooldownMs: number;
  readonly behavior: CreatureBehavior;
  readonly model: CreatureModel;
  readonly colors: readonly string[];
  readonly width: number;
  readonly height: number;
  readonly drops: string | null;
  /** `null` para criaturas que só nascem de outras (o slime pequeno). */
  readonly spawn: CreatureSpawn | null;
  /** Ao ser derrotada, vira outras criaturas (o slime que se divide). */
  readonly splitInto: { readonly creature: string; readonly count: number } | null;
  readonly interactions: readonly CreatureInteraction[];
  /** Item que a criatura deixa no chão de tempos em tempos (o ovo da galinha). */
  readonly lays: { readonly item: string; readonly everyMs: number } | null;
  /** Comida que faz o animal querer ter filhote; `null` para quem não tem. */
  readonly breedsWith: string | null;
  /** Quanto o filhote leva para crescer. */
  readonly babyGrowMs: number;
  /** Em vez de golpear, chia perto do herói e estoura (o creeper); `null` para quem golpeia. */
  readonly explodes: ExplosionSpec | null;
  /** O que a criatura fala quando o herói toca nela com o botão de usar (a Verity); `null` para quem não fala. */
  readonly greeting: string | null;
  /**
   * Herói do Pedro Maker que o boneco `maker-hero` veste; `null` nos outros
   * modelos. O desenho de cubos vem do próprio Maker, para ser o mesmo herói.
   */
  readonly hero: HeroId | null;
}

/* Plantações -------------------------------------------------------------------------- */

export type CropMaturity =
  | { readonly type: 'harvest'; readonly loot: string }
  | {
      readonly type: 'tree';
      readonly log: string;
      readonly leaves: string;
      readonly minHeight: number;
      readonly maxHeight: number;
    };

export interface CropDefinition {
  readonly id: string;
  readonly name: string;
  /** Bloco que representa a planta no mundo. */
  readonly block: string;
  /** Item que planta. */
  readonly seed: string;
  readonly stages: number;
  readonly stageMs: number;
  /** Multiplicador da velocidade com água a até 4 blocos. */
  readonly wateredSpeedup: number;
  /** Blocos em que a semente pode ser plantada. */
  readonly soil: readonly string[];
  readonly mature: CropMaturity;
}

/* Mundo ------------------------------------------------------------------------------- */

export interface OreVein {
  readonly block: string;
  /** Chance de cada bloco de pedra da pedreira virar este minério. */
  readonly chance: number;
  /** Altura máxima em que aparece. */
  readonly maxY: number;
}

/** Construção desenhada em camadas, do chão para cima; cada letra é um bloco. */
export interface StructureTemplate {
  readonly palette: Readonly<Record<string, string>>;
  /** `layers[y][z]` é uma linha de letras ao longo de x; `.` é ar. */
  readonly layers: readonly (readonly string[])[];
}

export interface WorldBlocks {
  readonly surface: string;
  readonly soil: string;
  readonly stone: string;
  readonly sand: string;
  readonly gravel: string;
  /** A nascente: a água do lago, do riacho e do balde. */
  readonly water: string;
  /** Água que escorreu de uma nascente; nasce e some sozinha, sem ir para o save. */
  readonly flowingWater: string;
  readonly bedrock: string;
  readonly log: string;
  readonly leaves: string;
  /** O que a enxada faz da grama e da terra. */
  readonly farmland: string;
  readonly decorations: readonly string[];
}

/** Uma estação do ano: duração do dia, crescimento das plantas, clima e cores do mundo. */
export interface SeasonDefinition {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  /** O aviso quando a estação chega. */
  readonly arrival: string;
  /** Multiplica o dia e a noite do relógio: o verão tem dias longos, o inverno noites longas. */
  readonly dayScale: number;
  readonly nightScale: number;
  /** Multiplica o crescimento das plantas; 0 é planta parada (fora da estufa). */
  readonly growth: number;
  /** Chance, a cada manhã, de chover e de nevar. */
  readonly rain: number;
  readonly snow: number;
  /** Troca de cores no mundo: a cor de antes e a da estação (a grama branca de neve). */
  readonly palette: Readonly<Record<string, string>>;
}

export interface CalendarDefinition {
  readonly daysPerSeason: number;
  /** Bloco de telhado que protege as plantas do inverno (a estufa). */
  readonly greenhouseBlock: string;
  /** A cada quantas noites tem lua cheia. */
  readonly fullMoonEvery: number;
  /** Quem aparece na lua cheia (o Rei Slime); `null` para ninguém. */
  readonly fullMoonVisitor: string | null;
  /** Em ordem: o ano começa na primeira. */
  readonly seasons: readonly SeasonDefinition[];
}

export interface WorldDefinition {
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly chunkSize: number;
  readonly seaLevel: number;
  readonly blocks: WorldBlocks;
  readonly terrain: {
    readonly baseHeight: number;
    readonly hillAmplitude: number;
    readonly hillScale: number;
    /** Faixa da borda que afunda até virar água: o limite natural do mundo. */
    readonly edgeWidth: number;
  };
  readonly lake: { readonly radius: number; readonly depth: number };
  readonly river: { readonly width: number; readonly meander: number };
  readonly forest: { readonly radius: number; readonly treeChance: number };
  readonly quarry: {
    readonly radius: number;
    readonly height: number;
    readonly ores: readonly OreVein[];
    /**
     * Minérios raros (o diamante), sorteados numa passada própria, cada um com
     * a sua semente: entrar um minério novo aqui não mexe nas árvores nem nas
     * flores dos mundos já salvos.
     */
    readonly rareOres: readonly OreVein[];
  };
  readonly farm: { readonly radius: number };
  readonly tree: { readonly minHeight: number; readonly maxHeight: number };
  readonly decorationChance: number;
  readonly house: StructureTemplate;
  readonly clock: { readonly dayMs: number; readonly nightMs: number };
  readonly calendar: CalendarDefinition;
  readonly water: { readonly maxSpread: number; readonly tickMs: number };
  readonly creatures: {
    readonly passiveCap: number;
    readonly hostileCap: number;
    readonly spawnIntervalMs: number;
    readonly minSpawnDistance: number;
    readonly maxSpawnDistance: number;
    /** Raio em volta de uma tocha onde inimigo nenhum nasce. */
    readonly torchSafeRadius: number;
  };
  readonly hero: {
    readonly maxHealth: number;
    readonly regenEveryMs: number;
    readonly reach: number;
    readonly invulnerableMs: number;
    /** Energia do modo Sobrevivência gentil. */
    readonly energy: { readonly max: number; readonly drainEveryMs: number; readonly lowAt: number };
    readonly startingInventory: readonly ItemAmount[];
  };
}

/* Drops e missões --------------------------------------------------------------------- */

export interface LootEntry {
  readonly item: string;
  readonly min: number;
  readonly max: number;
  /** De 0 a 1. */
  readonly chance: number;
}

export interface LootTable {
  readonly id: string;
  readonly entries: readonly LootEntry[];
}

export const GOAL_TRIGGERS = ['obtain', 'place', 'harvest', 'defeat', 'sleep'] as const;

export type GoalTriggerType = (typeof GOAL_TRIGGERS)[number];

export interface GoalDefinition {
  readonly id: string;
  readonly title: string;
  readonly emoji: string;
  readonly hint: string;
  readonly trigger: GoalTriggerType;
  /** Item, bloco, plantação ou criatura do gatilho; `null` em "dormir". */
  readonly target: string | null;
  readonly count: number;
}

/* Tudo junto -------------------------------------------------------------------------- */

export interface CraftContent {
  readonly blocks: readonly BlockDefinition[];
  readonly items: readonly ItemDefinition[];
  readonly recipes: RecipeBook;
  readonly creatures: readonly CreatureDefinition[];
  readonly crops: readonly CropDefinition[];
  readonly world: WorldDefinition;
  readonly lootTables: readonly LootTable[];
  readonly goals: readonly GoalDefinition[];
}
