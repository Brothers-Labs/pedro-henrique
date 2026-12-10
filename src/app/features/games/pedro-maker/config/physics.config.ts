/**
 * Números da física do Pedro Maker.
 *
 * Vivem fora do motor porque o validador de fases usa os mesmos valores para
 * garantir que todo pulo pedido por uma fase é um pulo possível.
 */

/** Lado de uma célula da grade, em pixels do mundo. */
export const TILE_SIZE = 48;

/** Resolução lógica do jogo: 16:9, escalada para caber em qualquer tela. */
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

/** Altura padrão das fases, em células: exatamente uma tela. */
export const DEFAULT_LEVEL_HEIGHT = VIEW_HEIGHT / TILE_SIZE;

export const GRAVITY = 1900;

export const PLAYER_PHYSICS = {
  /** Caixa de colisão menor que o desenho: encostar de raspão não machuca. */
  bodyWidth: 26,
  bodyHeight: 50,
  walkSpeed: 270,
  runSpeed: 380,
  turboMultiplier: 1.35,
  groundAcceleration: 2400,
  groundDeceleration: 2800,
  iceDeceleration: 420,
  airAcceleration: 1700,
  jumpVelocity: 820,
  /** Pulo 40% mais alto: a altura cresce com o quadrado da velocidade. */
  superJumpMultiplier: Math.sqrt(1.4),
  /** Soltar o botão cedo corta o pulo, e é assim que se faz pulinho curto. */
  jumpCutMultiplier: 0.45,
  springVelocity: 1250,
  /** Quique do bloco musical: alto segurando o pulo, um saltinho se soltar. */
  noteBlockVelocity: 1050,
  stompBounceVelocity: 560,
  maxFallSpeed: 980,
  /** Tolerâncias que perdoam o pulo apertado um instante antes ou depois. */
  coyoteTimeMs: 110,
  jumpBufferMs: 140,
  /** Margem de cima do inimigo que ainda conta como pisão. */
  stompTolerance: 18,
} as const;

/**
 * Alcance usado pelo validador.
 *
 * É mais curto que o pulo de verdade: a fase aprovada aqui sobra folga para
 * uma criança de sete anos, que não pula no último pixel da plataforma.
 */
export const VALIDATION_PHYSICS = {
  jumpVelocity: PLAYER_PHYSICS.jumpVelocity * 0.94,
  springVelocity: PLAYER_PHYSICS.springVelocity * 0.94,
  horizontalSpeed: PLAYER_PHYSICS.walkSpeed * 0.92,
  halfBodyWidth: PLAYER_PHYSICS.bodyWidth / 2,
  bodyHeight: PLAYER_PHYSICS.bodyHeight,
  stepSeconds: 1 / 60,
  maxSteps: 240,
} as const;

export const POWER_UP_DURATION_MS = {
  'super-jump': 20000,
  turbo: 12000,
  magnet: 15000,
  wings: 20000,
  star: 10000,
  'giga-mushroom': 10000,
  'turbo-mushroom': 10000,
  'magnet-mushroom': 15000,
  'tall-mushroom': 12000,
  /** Curtinho de propósito: com os comandos trocados, oito segundos já são um desafio. */
  'reverse-mushroom': 8000,
  'mini-mushroom': 12000,
  /** Moedas de multiplicação: tempo de pegar uma boa fileira de moedas. */
  'coin-x2': 15000,
  'coin-x4': 15000,
  'coin-x1000': 15000,
  'coin-x9999': 15000,
  /** Voar à vontade cansa a fase: doze segundos bastam para atravessar um buraco grande. */
  'wing-cap': 12000,
  /** Escudo, cogumelos, flores e trajes duram até proteger de um toque. */
  shield: 0,
  mushroom: 0,
  'fire-flower': 0,
  'ice-flower': 0,
  'bubble-flower': 0,
  'cat-mushroom': 0,
  'leaf-mushroom': 0,
  'raccoon-leaf': 0,
  'propeller-mushroom': 0,
  boot: 0,
  hammer: 0,
  'penguin-suit': 0,
  /** O cogumelo de vida age na hora: enche os corações. */
  'one-up': 0,
  /** O Cogumelo 1UP também age na hora: um coração a mais no placar. */
  'extra-life-mushroom': 0,
  /** O troca-personagem também age na hora: o herói vira outro. */
  'swap-mushroom': 0,
  /** O Cogumelo Pedrerê também: o herói vira o Pedro do Pedro Pedrerê na hora. */
  'pedrere-mushroom': 0,
  /** O Cogumelo Cereja também: o clone aparece na hora e fica até se machucar. */
  'double-cherry': 0,
  /** O elefante é um traje: dura até proteger de um toque. */
  'elephant-mushroom': 0,
  /** A Flor Estrela Azul age na hora: o fim da fase vira o chefão. */
  'blue-star-flower': 0,
} as const;

/**
 * Nadar: dentro da água a gravidade quase some, a queda é lenta e cada
 * apertada de pulo é uma braçada. Na superfície, a braçada vira um salto para
 * fora — é assim que se sai do mar.
 */
export const SWIM_PHYSICS = {
  gravityScale: 0.22,
  maxSinkSpeed: 150,
  strokeVelocity: 380,
  /** Fração do pulo normal ao sair da água pela superfície. */
  leapMultiplier: 0.9,
  speedMultiplier: 0.6,
} as const;

/**
 * Cogumelo Gato: no ar, empurrando uma parede, o herói sobe por ela por um
 * tempinho, que só recarrega no chão — assim não dá para escalar para sempre.
 * Pular grudado na parede lança o herói para o lado de lá.
 */
export const CAT_SUIT_PHYSICS = {
  climbSpeed: 260,
  climbMs: 1400,
  /** Fração do pulo normal no pulo de parede. */
  wallJumpMultiplier: 0.9,
  wallJumpPush: 340,
} as const;

/** Cogumelo Folha: segurando o pulo enquanto cai, o herói plana devagar. */
export const LEAF_SUIT_PHYSICS = {
  glideFallSpeed: 110,
} as const;

/**
 * Folha do Guaxinim: segurando o pulo no ar, o herói sobe voando a uma
 * velocidade fixa — ao contrário da folha, que só freia a queda. O fôlego do
 * voo só recarrega no chão. O botão de ação gira o rabo, que derruba inimigos e
 * quebra tijolos ao alcance.
 */
export const RACCOON_SUIT_PHYSICS = {
  flySpeed: 300,
  flightMs: 900,
  tailSpinMs: 320,
  /** Espera entre um giro e outro: segurar o botão não vira um liquidificador. */
  tailSpinCooldownMs: 450,
  /** Quanto o rabo alcança além da caixa do herói, para cada lado. */
  tailReach: 40,
} as const;

/**
 * Cogumelo de Voar: o botão de ação gira a hélice e lança o herói para cima,
 * uns seis blocos. Uma vez por pulo: a hélice só recarrega no chão. Na descida,
 * segurando o pulo, a hélice gira devagar e o herói cai como um helicóptero.
 */
export const PROPELLER_SUIT_PHYSICS = {
  launchVelocity: 1050,
  spinFallSpeed: 130,
  /** Quanto tempo a hélice gira rápido depois do lançamento, no desenho. */
  spinMs: 600,
} as const;

/**
 * Chapéu de Voar: enquanto dura, segurar o pulo no ar faz o herói subir, sem
 * fôlego que acabe; soltando, ele plana devagar. A asa também empurra para a
 * frente: voando, o herói é um pouco mais rápido.
 */
export const WING_CAP_PHYSICS = {
  flySpeed: 340,
  glideFallSpeed: 140,
  airSpeedMultiplier: 1.2,
} as const;

/**
 * Martelo Gigante: o botão de ação dá uma martelada na frente do herói. Ela
 * derruba qualquer inimigo e aciona os blocos ao alcance, como uma cabeçada.
 */
export const HAMMER_PHYSICS = {
  /** Quanto a martelada alcança à frente da caixa do herói. */
  reach: 52,
  /**
   * Um tantinho acima da caixa, para pegar o bloco na altura da cabeça. Para
   * baixo, só até os pés: o tijolo do chão em que o herói pisa fica, e ele não afunda.
   */
  headroom: 10,
  swingMs: 260,
  /** Espera entre uma martelada e outra: o martelo é pesado. */
  cooldownMs: 420,
} as const;

/** Roupa de Pinguim: na água, o pinguim nada ligeiro e cada braçada vai mais longe. */
export const PENGUIN_SUIT_PHYSICS = {
  swimSpeedMultiplier: 1.1,
  strokeMultiplier: 1.3,
} as const;

/**
 * Cogumelo Cereja: cada um traz um clone do herói, que aperta os mesmos
 * botões. Há um teto, para a tela não virar uma multidão.
 */
export const DOUBLE_CHERRY = {
  maxClones: 3,
  /** Distância entre o herói e o clone que aparece, em pixels: um do lado do outro. */
  spawnGap: TILE_SIZE * 0.8,
} as const;

/** Bloco POW: quantas batidas aguenta, e até onde derruba os inimigos, para cada lado. */
export const POW_BLOCK = {
  hits: 3,
  reach: VIEW_WIDTH * 0.6,
} as const;

/** Nos últimos segundos do Giga e dos cogumelos com tempo o herói pisca, avisando que o efeito vai acabar. */
export const POWER_UP_WARNING_MS = 2500;

/**
 * Giga Cogumelo: por alguns segundos a caixa de colisão dobra de tamanho, o
 * herói não se machuca, derruba inimigos e quebra tijolos só de encostar.
 * Antes de acabar, ele pisca para avisar.
 */
export const GIGA_PHYSICS = {
  bodyScale: 2,
  /** Folga além da caixa que ainda conta como esbarrão num tijolo. */
  brickReach: 2,
} as const;

/**
 * Cogumelo Cereja de Elefante: andando contra um tijolo, a tromba o quebra.
 * Só o tijolo da frente: o do chão e o do teto ficam, como com o Martelo.
 */
export const ELEPHANT_PHYSICS = {
  /** Folga à frente da caixa que ainda conta como empurrar o tijolo. */
  brickReach: 4,
} as const;

/**
 * Cogumelo Turbo: mais rápido que o Turbo dos power-ups e com arrancada forte,
 * para a criança sentir a diferença logo no primeiro passo. O rastro de
 * faíscas mostra que o efeito está ligado.
 */
export const TURBO_MUSHROOM_PHYSICS = {
  speedMultiplier: 1.6,
  accelerationMultiplier: 1.6,
  trailIntervalMs: 70,
  /** Abaixo desta velocidade o herói está quase parado e não deixa rastro. */
  trailMinSpeed: 120,
} as const;

/**
 * Cogumelo Alto: o herói fica comprido e magrelo, com a cabeça lá em cima — mas
 * o músculo é fraco, e ele pula mais baixo e anda mais devagar. A caixa de
 * colisão só cresce para cima e continua abaixo de dois blocos (96 pixels),
 * então passa em todo lugar em que o herói normal passa.
 */
export const TALL_MUSHROOM_PHYSICS = {
  heightScale: 1.8,
  /** Músculo fraco: o pulo tem esta fração da velocidade normal. */
  jumpMultiplier: 0.85,
  speedMultiplier: 0.85,
} as const;

/**
 * Cogumelo de Encolher: o herói fica do tamanho de meio bloco e, levinho, pula
 * um pouco mais alto. A caixa de colisão encolhe por igual com os pés no mesmo
 * lugar e passa nos buraquinhos de um bloco só, onde o herói normal não cabe.
 * Quando o efeito acaba dentro de um buraquinho, ele continua pequeno até ter
 * espaço para crescer de novo.
 */
/** Agachado (S ou seta para baixo), o herói fica com esta fração da altura e para de andar. */
export const CROUCH_PHYSICS = {
  heightScale: 0.6,
} as const;

export const MINI_MUSHROOM_PHYSICS = {
  bodyScale: 0.5,
  /** Levinho: o pulo tem esta fração da velocidade normal. */
  jumpMultiplier: 1.1,
} as const;

/** Bolas de fogo da Flor de Fogo: quicam pelo chão e somem ao bater numa parede. */
export const FIREBALL_PHYSICS = {
  size: 18,
  speed: 560,
  bounceVelocity: 420,
  maxFallSpeed: 700,
  lifeMs: 1800,
  /** Bolas no ar ao mesmo tempo: segurar o botão não vira uma metralhadora. */
  maxAlive: 2,
} as const;

/** Bolas de gelo da Flor de Gelo: mais lentas e rasteiras que as de fogo. */
export const ICEBALL_PHYSICS = {
  speed: 430,
  bounceVelocity: 300,
} as const;

/**
 * Bolhas da Flor de Bolha: sem gravidade, voam reto e devagar, passam por
 * cima dos buracos e da água e duram mais que as bolas, para a criança ver a
 * bolha chegando no inimigo. São grandes e flutuam rente ao chão de onde
 * saíram: pegam até o slime, que é baixinho.
 */
export const BUBBLE_PHYSICS = {
  size: 40,
  /** Folga entre o pé do herói e a bolha que sai: ela não raspa no chão. */
  groundGap: 8,
  speed: 300,
  bounceVelocity: 0,
  lifeMs: 2200,
  /** Sobe e desce de leve enquanto voa: quanto, em pixels por segundo. */
  bobVelocity: 70,
  /** Uma onda a cada tantos milissegundos. */
  bobPeriodMs: 600,
} as const;

/**
 * Cogumelo 1UP: cada um dá um coração a mais, que passa do máximo da fase.
 * Há um teto, para o placar continuar cabendo na tela.
 */
export const EXTRA_LIFE = {
  maxExtraHearts: 5,
} as const;

/**
 * Vidas da partida, mostradas ao lado do herói no placar.
 *
 * Cair com os corações vazios gasta uma vida; cada 100 moedas e cada
 * Cogumelo 1UP dão uma. Sem vidas, a fase recomeça do zero, com as vidas
 * do começo. O teto mantém o número cabendo no placar.
 */
export const LIVES = {
  starting: 3,
  coinsPerLife: 100,
  max: 99,
} as const;

/** Quanto tempo um inimigo atingido pelo gelo fica congelado antes de derreter. */
export const FROZEN_ENEMY_MS = 5000;

/**
 * Escorregador: a rampa desce `height` blocos em `length` blocos de largura.
 * A velocidade cresce do embalo inicial até o máximo; a altura cabe num pulo.
 */
export const SLIDE_PHYSICS = {
  length: 3,
  height: 3,
  startSpeed: 320,
  acceleration: 1100,
  maxSpeed: 820,
} as const;

/** Tamanho do Pedro com o Super Cogumelo, só no desenho: a colisão não muda. */
export const BIG_PEDRO_SCALE = 1.35;

/** Tamanho do Pedro gigante no desenho: o dobro do grande, como a caixa de colisão. */
export const GIGA_PEDRO_SCALE = BIG_PEDRO_SCALE * GIGA_PHYSICS.bodyScale;

/** No desenho, o Pedro do Cogumelo Alto estica na altura e afina nos lados. */
export const TALL_PEDRO_STRETCH = TALL_MUSHROOM_PHYSICS.heightScale;
export const TALL_PEDRO_THINNING = 0.8;

/** No desenho, o Pedro do Cogumelo de Encolher fica do tamanho da caixa de colisão encolhida. */
export const MINI_PEDRO_SCALE = MINI_MUSHROOM_PHYSICS.bodyScale;

/** Raio de atração do ímã, em pixels. */
export const MAGNET_RADIUS = 190;

/** O Cogumelo Ímã puxa de mais longe que o ímã antigo: quase meia tela. */
export const MAGNET_MUSHROOM_RADIUS = 320;

/** Moedas que um bloco surpresa de moedas solta. */
export const SURPRISE_COIN_COUNT = 5;

/** Cabeçadas que o bloco de moedas aguenta, uma moeda por cabeçada. */
export const MULTI_COIN_BLOCK_COUNT = 8;

/** Quanto valem as moedas gigantes. */
export const BIG_COIN_VALUE = 10;
export const HUGE_COIN_VALUE = 50;
