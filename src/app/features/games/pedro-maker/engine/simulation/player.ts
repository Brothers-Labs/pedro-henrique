import type { HeroAbilities } from '../../config/hero.config';
import {
  CAT_SUIT_PHYSICS,
  CROUCH_PHYSICS,
  GIGA_PHYSICS,
  HAMMER_PHYSICS,
  LEAF_SUIT_PHYSICS,
  PENGUIN_SUIT_PHYSICS,
  PLAYER_PHYSICS,
  POWER_UP_DURATION_MS,
  POWER_UP_WARNING_MS,
  PROPELLER_SUIT_PHYSICS,
  RACCOON_SUIT_PHYSICS,
  SLIDE_PHYSICS,
  SWIM_PHYSICS,
  MINI_MUSHROOM_PHYSICS,
  TALL_MUSHROOM_PHYSICS,
  TURBO_MUSHROOM_PHYSICS,
  WING_CAP_PHYSICS,
} from '../../config/physics.config';
import type { PowerUpKind } from '../../models/level.model';
import type { MakerSoundCue } from '../../models/session.model';
import type { InputSnapshot } from '../input/input-snapshot';
import { CLIMB_CHAIN, type ClimbChainGrip } from './climb-chains';
import type { BallElement } from './fireballs';
import { bottom, centerX, createBody, type PhysicsBody, placeFeet, type WorldArea } from './physics-body';
import { rampSurfaceY, type SlideRamp } from './slides';
import type { VisualEventQueue } from './visual-events';

export type PlayerMode = 'IDLE' | 'RUN' | 'JUMP' | 'FALL' | 'SLIDE' | 'HIT' | 'DEAD' | 'WIN';

/** O que o jogador precisa da partida, sem conhecer a partida inteira. */
export interface PlayerHost {
  readonly effects: VisualEventQueue;
  playSound(cue: MakerSoundCue): void;
  onPowerUpEnded(kind: PowerUpKind): void;
  /** Cabe um corpo nesta área sem ficar preso no cenário? */
  hasRoomFor(area: WorldArea): boolean;
}

/** O que há em volta do Pedro neste passo, medido pela partida. */
export interface PlayerSurroundings {
  readonly isOnIce: boolean;
  readonly isInWater: boolean;
  /** Dentro da água, mas com a cabeça para fora: a braçada vira salto. */
  readonly isAtWaterSurface: boolean;
  /** Pendurado numa Corrente de Subir; `null` longe de todas. Opcional: sem correntes na fase, nem é medido. */
  readonly climbChain?: ClimbChainGrip | null;
}

/** Poderes que duram até proteger de um toque, em vez de acabar com o tempo. */
const PROTECTIVE_POWER_UPS: ReadonlySet<PowerUpKind> = new Set<PowerUpKind>([
  'shield',
  'mushroom',
  'fire-flower',
  'ice-flower',
  'bubble-flower',
  'cat-mushroom',
  'leaf-mushroom',
  'raccoon-leaf',
  'propeller-mushroom',
  'boot',
  'hammer',
  'penguin-suit',
  'elephant-mushroom',
]);

/**
 * Trajes: fazem o herói crescer e dão um jeito próprio de se mexer ou atacar.
 * Só se veste um de cada vez — pegar outro troca o de antes.
 */
export const SUIT_POWER_UPS = [
  'fire-flower',
  'ice-flower',
  'bubble-flower',
  'cat-mushroom',
  'leaf-mushroom',
  'raccoon-leaf',
  'propeller-mushroom',
  'boot',
  'hammer',
  'penguin-suit',
  'elephant-mushroom',
] as const satisfies readonly PowerUpKind[];

const SUIT_SET: ReadonlySet<PowerUpKind> = new Set<PowerUpKind>(SUIT_POWER_UPS);

/** Cada flor lança o seu elemento; pegar uma troca a outra. A Roupa de Pinguim lança gelo, como a Flor de Gelo. */
const FLOWER_ELEMENTS = [
  ['fire-flower', 'fire'],
  ['ice-flower', 'ice'],
  ['bubble-flower', 'bubble'],
  ['penguin-suit', 'ice'],
] as const satisfies readonly (readonly [PowerUpKind, BallElement])[];

/** Tamanho da caixa de colisão em relação à normal, na largura e na altura. */
interface BodyScale {
  readonly width: number;
  readonly height: number;
}

const NORMAL_SCALE: BodyScale = { width: 1, height: 1 };
const GIGA_SCALE: BodyScale = { width: GIGA_PHYSICS.bodyScale, height: GIGA_PHYSICS.bodyScale };
const TALL_SCALE: BodyScale = { width: 1, height: TALL_MUSHROOM_PHYSICS.heightScale };
const MINI_SCALE: BodyScale = { width: MINI_MUSHROOM_PHYSICS.bodyScale, height: MINI_MUSHROOM_PHYSICS.bodyScale };

/** Os cogumelos que fazem a caixa de colisão crescer. */
const GROWTH_MUSHROOMS: readonly PowerUpKind[] = ['giga-mushroom', 'tall-mushroom'];

/** Descida em andamento num escorregador. */
interface SlideRide {
  readonly ramp: SlideRamp;
  speed: number;
}

/** Viagem até o centro do portal, desenhada pela tela a partir destes pontos. */
export interface Celebration {
  readonly startedAt: number;
  readonly fromX: number;
  readonly fromY: number;
  readonly toX: number;
  readonly toY: number;
}

/** Duração do "ai!" depois de um toque. */
const HIT_POSE_MS = 320;

/** Velocidade de queda a partir da qual o pouso levanta poeira. */
const DUST_LANDING_SPEED = 420;

/** Correndo, uma nuvenzinha de poeira a cada tantos milissegundos. */
const RUN_DUST_INTERVAL_MS = 220;
const RUN_DUST_SPEED = 200;

/**
 * O Pedro em movimento.
 *
 * Aqui mora a sensação do controle: aceleração e freio suaves, gelo
 * escorregadio, pulo que perdoa o botão apertado um pouquinho cedo ou tarde,
 * pulo curto ao soltar o botão, pulo duplo com a Asa, escalada e pulo de
 * parede com o Cogumelo Gato, voo planado com o Cogumelo Folha, voo curto e
 * giro de rabo com a Folha do Guaxinim, o corpo gigante do Giga Cogumelo,
 * a disparada do Cogumelo Turbo, o corpo comprido do Cogumelo Alto, os
 * comandos trocados do Cogumelo Reverso, o corpinho do Cogumelo de Encolher,
 * a hélice do Cogumelo de Voar, o voo do Chapéu de Voar, a martelada do
 * Martelo Gigante, o pinguim que não escorrega e nada ligeiro,
 * braçadas na água, a descida no escorregador
 * e a piscada de invencibilidade depois de um toque.
 *
 * Todo tempo aqui é o relógio da partida, e não o do navegador — assim a pausa
 * não consome power-up nem invencibilidade.
 *
 * Cada herói ajusta pulo e freio pelas próprias habilidades; a caixa de
 * colisão é a mesma para todos, e por isso toda fase serve para qualquer um.
 * Só o Giga Cogumelo e o Cogumelo Alto a aumentam, e o Cogumelo de Encolher a
 * diminui, todos por pouco tempo.
 */
export class Player {
  readonly body: PhysicsBody = createBody(PLAYER_PHYSICS.bodyWidth, PLAYER_PHYSICS.bodyHeight, true, PLAYER_PHYSICS.maxFallSpeed);

  mode: PlayerMode = 'IDLE';
  /** 1 olhando para a direita, -1 para a esquerda. */
  facing: 1 | -1 = 1;
  isInWater = false;
  celebration: Celebration | null = null;

  private readonly timedPowerUps = new Map<PowerUpKind, number>();
  private readonly protections = new Set<PowerUpKind>();
  private lastGroundedAt = Number.NEGATIVE_INFINITY;
  private lastJumpPressedAt = Number.NEGATIVE_INFINITY;
  private isJumpCut = true;
  private hasUsedDoubleJump = false;
  private invincibleUntil = 0;
  private hitPoseUntil = 0;
  private wasGrounded = false;
  private previousFallSpeed = 0;
  private lastRunDustAt = 0;
  private slideRide: SlideRide | null = null;
  private climbTimeLeftMs: number = CAT_SUIT_PHYSICS.climbMs;
  private climbing = false;
  private onClimbChain = false;
  private gliding = false;
  private flightTimeLeftMs: number = RACCOON_SUIT_PHYSICS.flightMs;
  private flying = false;
  private tailSpinStartedAt = Number.NEGATIVE_INFINITY;
  private lastTurboTrailAt = Number.NEGATIVE_INFINITY;
  private propellerLaunchedAt = Number.NEGATIVE_INFINITY;
  private hasUsedPropeller = false;
  private spinningDown = false;
  private hammerSwungAt = Number.NEGATIVE_INFINITY;
  /** Tamanho escolhido pelos cogumelos; agachar encolhe a altura por cima dele. */
  private scale: BodyScale = NORMAL_SCALE;
  private crouching = false;

  constructor(
    feetX: number,
    feetY: number,
    private readonly host: PlayerHost,
    private abilities: HeroAbilities,
  ) {
    placeFeet(this.body, feetX, feetY);
  }

  /** O Cogumelo Troca-Personagem trouxe outro herói: pulo e freio passam a ser os dele. */
  changeAbilities(abilities: HeroAbilities): void {
    this.abilities = abilities;
  }

  get isGrounded(): boolean {
    return this.body.blockedDown;
  }

  get isActive(): boolean {
    return this.mode !== 'DEAD' && this.mode !== 'WIN';
  }

  get hasShield(): boolean {
    return this.protections.has('shield');
  }

  /** Com o Super Cogumelo (ou uma flor, que também faz crescer) o Pedro fica grande. */
  get isBig(): boolean {
    return this.protections.has('mushroom');
  }

  get isSliding(): boolean {
    return this.slideRide !== null;
  }

  /** Subindo uma parede com o Cogumelo Gato ou pendurado numa Corrente de Subir. */
  get isClimbing(): boolean {
    return this.climbing;
  }

  /** Pendurado numa Corrente de Subir neste passo. */
  get isOnClimbChain(): boolean {
    return this.onClimbChain;
  }

  /** Planando com o Cogumelo Folha. */
  get isGliding(): boolean {
    return this.gliding;
  }

  /** Subindo no ar com a Folha do Guaxinim ou com o Chapéu de Voar. */
  get isFlying(): boolean {
    return this.flying;
  }

  /** Caindo devagar com a hélice do Cogumelo de Voar girando. */
  get isSpinningDown(): boolean {
    return this.spinningDown;
  }

  /** Com o corpo dobrado do Giga Cogumelo. */
  get isGiant(): boolean {
    return this.scale === GIGA_SCALE;
  }

  /** Com o corpo comprido do Cogumelo Alto: mais alto, mas da largura de sempre. */
  get isTall(): boolean {
    return this.scale === TALL_SCALE;
  }

  /** Com o corpinho do Cogumelo de Encolher: menor que o normal na largura e na altura. */
  get isMini(): boolean {
    return this.scale === MINI_SCALE;
  }

  /** Agachado no chão: mais baixo, e parado enquanto a tecla de agachar estiver apertada. */
  get isCrouching(): boolean {
    return this.crouching;
  }

  /** Super Estrela ou Giga Cogumelo: encostar derruba o inimigo, e nada machuca. */
  get defeatsEnemiesOnTouch(): boolean {
    return this.timedPowerUps.has('star') || this.timedPowerUps.has('giga-mushroom');
  }

  /** O que o botão de ação lança: fogo, gelo, bolha ou nada, conforme a flor. */
  get flowerElement(): BallElement | null {
    return FLOWER_ELEMENTS.find(([flower]) => this.protections.has(flower))?.[1] ?? null;
  }

  isSpinningTail(now: number): boolean {
    return now - this.tailSpinStartedAt < RACCOON_SUIT_PHYSICS.tailSpinMs;
  }

  /** A hélice acabou de lançar o herói: no desenho, ela gira rápido. */
  isLaunchingPropeller(now: number): boolean {
    return now - this.propellerLaunchedAt < PROPELLER_SUIT_PHYSICS.spinMs;
  }

  /** Quanto da martelada já foi, de 0 (martelo lá em cima) a 1 (no chão); `null` sem martelada. */
  hammerSwingProgress(now: number): number | null {
    const elapsed = now - this.hammerSwungAt;

    return elapsed >= 0 && elapsed < HAMMER_PHYSICS.swingMs ? elapsed / HAMMER_PHYSICS.swingMs : null;
  }

  /** Nos últimos segundos de um poder com tempo (o Giga, o Turbo, o Ímã, o Alto, o Reverso ou o de Encolher) o herói pisca, para avisar que vai acabar. */
  isPowerUpEnding(kind: PowerUpKind, now: number): boolean {
    const expiresAt = this.timedPowerUps.get(kind);

    return expiresAt !== undefined && expiresAt - now <= POWER_UP_WARNING_MS;
  }

  isInvincible(now: number): boolean {
    return now < this.invincibleUntil;
  }

  hasPowerUp(kind: PowerUpKind): boolean {
    return PROTECTIVE_POWER_UPS.has(kind) ? this.protections.has(kind) : this.timedPowerUps.has(kind);
  }

  placeFeetAt(feetX: number, feetY: number): void {
    this.stopSliding();
    placeFeet(this.body, feetX, feetY);
  }

  /** Pousou na rampa: dali em diante quem leva é o escorregador, até o fim dele ou um pulo. */
  startSliding(ramp: SlideRamp): void {
    this.slideRide = { ramp, speed: Math.max(SLIDE_PHYSICS.startSpeed, Math.abs(this.body.vx)) };
    this.body.hasGravity = false;
    this.body.riding = null;
    this.facing = ramp.bottomX > ramp.topX ? 1 : -1;
  }

  /** Decide a velocidade deste passo; a física move o corpo logo depois. */
  control(now: number, deltaMs: number, pressed: InputSnapshot, surroundings: PlayerSurroundings): void {
    this.expirePowerUps(now);

    const input = this.reverseControls(pressed);

    this.climbing = false;
    this.onClimbChain = false;
    this.gliding = false;
    this.flying = false;
    this.spinningDown = false;

    if (!this.isActive) {
      return;
    }

    this.fitBodySize();
    this.updateCrouch(input.crouch);

    const grounded = this.isGrounded;

    if (grounded) {
      this.lastGroundedAt = now;
      this.hasUsedDoubleJump = false;
      this.climbTimeLeftMs = CAT_SUIT_PHYSICS.climbMs;
      this.flightTimeLeftMs = RACCOON_SUIT_PHYSICS.flightMs;
      this.rechargePropeller(now);
    }

    if (this.slideRide) {
      this.rideSlide(this.slideRide, deltaMs / 1000, input);
      this.wasGrounded = false;
      this.previousFallSpeed = this.body.vy;
      return;
    }

    // O pinguim não escorrega: no gelo, ele anda e freia como no chão.
    const slipsOnIce = surroundings.isOnIce && !this.protections.has('penguin-suit');

    this.handleWater(surroundings.isInWater);
    this.handleLanding(grounded);
    this.moveHorizontally(deltaMs / 1000, input, grounded, slipsOnIce);
    this.kickUpDust(now, grounded);
    this.leaveTurboTrail(now);

    if (this.isInWater) {
      this.handleSwim(input, surroundings.isAtWaterSurface);
    } else if (surroundings.climbChain && this.climbChain(now, input, grounded, surroundings.climbChain)) {
      // A corrente cuidou da subida (ou do pulo para fora dela) neste passo.
    } else if (!this.climbWall(deltaMs, input, grounded) && !this.fly(now, deltaMs, input, grounded) && !this.soar(now, input, grounded)) {
      this.handleJump(now, input, grounded);
      this.glide(input, grounded);
      this.spinDown(input, grounded);
    }

    this.updateMode(now, grounded);

    this.wasGrounded = grounded;
    this.previousFallSpeed = this.body.vy;
  }

  /**
   * Impulso para cima vindo de fora: mola ou pisão em inimigo.
   *
   * A mola nunca é cortada; o pisão vira pulo alto só se o botão de pular
   * estiver apertado, e um quiquinho se não estiver.
   */
  bounce(velocity: number, canBeCut: boolean): void {
    this.stopSliding();
    this.body.vy = -velocity;
    this.body.riding = null;
    this.isJumpCut = !canBeCut;
    this.hasUsedDoubleJump = false;
  }

  /** Empurrão para baixo (a mola do teto): o herói despenca na hora, mesmo segurando o pulo. */
  pushDown(velocity: number): void {
    this.stopSliding();
    this.body.vy = velocity;
    this.body.riding = null;
  }

  grantPowerUp(kind: PowerUpKind, now: number): void {
    if (!PROTECTIVE_POWER_UPS.has(kind)) {
      this.timedPowerUps.set(kind, now + POWER_UP_DURATION_MS[kind]);
      this.keepLatestSize(kind);
      return;
    }

    this.protections.add(kind);

    if (SUIT_SET.has(kind)) {
      this.protections.add('mushroom');
      this.dropOtherSuits(kind);
    }
  }

  /**
   * Crescer e encolher ao mesmo tempo não combina: vale o último cogumelo
   * pego. O de Encolher desliga o Giga e o Alto, e eles desligam o de Encolher.
   */
  private keepLatestSize(kind: PowerUpKind): void {
    if (kind === 'mini-mushroom') {
      for (const growth of GROWTH_MUSHROOMS) {
        this.timedPowerUps.delete(growth);
      }
    } else if (GROWTH_MUSHROOMS.includes(kind)) {
      this.timedPowerUps.delete('mini-mushroom');
    }
  }

  /** Folha do Guaxinim: começa um giro de rabo, se o anterior já acabou de descansar. */
  startTailSpin(now: number): boolean {
    const isResting = now - this.tailSpinStartedAt < RACCOON_SUIT_PHYSICS.tailSpinCooldownMs;

    if (!this.isActive || isResting || !this.protections.has('raccoon-leaf')) {
      return false;
    }

    this.tailSpinStartedAt = now;

    return true;
  }

  /**
   * Cogumelo de Voar: a hélice lança o herói para cima, do chão ou do ar, uma
   * vez por pulo. O lançamento não é cortado ao soltar o pulo: é a hélice que
   * empurra, e não as pernas.
   */
  launchPropeller(now: number): boolean {
    if (!this.isActive || this.hasUsedPropeller || this.isInWater || !this.protections.has('propeller-mushroom')) {
      return false;
    }

    this.stopSliding();
    this.hasUsedPropeller = true;
    this.propellerLaunchedAt = now;
    this.body.vy = -PROPELLER_SUIT_PHYSICS.launchVelocity;
    this.body.riding = null;
    this.isJumpCut = true;
    this.lastGroundedAt = Number.NEGATIVE_INFINITY;

    return true;
  }

  /**
   * Martelo Gigante ou elefante: começa uma martelada (ou uma trombada, que
   * acerta o mesmo pedaço na frente do herói), se o golpe anterior já descansou.
   */
  startHammerSwing(now: number): boolean {
    const isResting = now - this.hammerSwungAt < HAMMER_PHYSICS.cooldownMs;
    const canStrike = this.protections.has('hammer') || this.protections.has('elephant-mushroom');

    if (!this.isActive || isResting || !canStrike) {
      return false;
    }

    this.hammerSwungAt = now;

    return true;
  }

  /** Tira um poder de proteção, gasto num toque. */
  losePowerUp(kind: PowerUpKind): void {
    this.protections.delete(kind);
  }

  clearPowerUps(): void {
    this.timedPowerUps.clear();
    this.protections.clear();
  }

  makeInvincible(now: number, durationMs: number): void {
    this.invincibleUntil = now + durationMs;
  }

  showHitPose(now: number, knockbackDirection: number): void {
    this.stopSliding();
    this.hitPoseUntil = now + HIT_POSE_MS;
    this.body.vx = knockbackDirection * 220;
    this.body.vy = -380;
    this.body.riding = null;
    this.mode = 'HIT';
  }

  defeat(): void {
    this.stopSliding();
    this.mode = 'DEAD';
    this.body.vx = 0;
    this.body.vy = 0;
  }

  /** Vitória: o Pedro para e viaja girando até o centro do portal. */
  celebrate(now: number, portalX: number, portalY: number): void {
    this.stopSliding();
    this.mode = 'WIN';
    this.body.vx = 0;
    this.body.vy = 0;
    this.celebration = {
      startedAt: now,
      fromX: centerX(this.body),
      fromY: bottom(this.body),
      toX: portalX,
      toY: portalY,
    };
  }

  /** Volta ao jogo depois de um checkpoint: parado, visível e com gravidade. */
  revive(now: number, invincibilityMs: number): void {
    this.mode = 'IDLE';
    this.celebration = null;
    this.body.vx = 0;
    this.body.vy = 0;
    this.wasGrounded = false;
    this.previousFallSpeed = 0;
    this.makeInvincible(now, invincibilityMs);
  }

  /**
   * Um passo de descida: acelera, gruda os pés na rampa e aponta a velocidade
   * ao longo dela, para a física mover o corpo. No fim da rampa, ou batendo
   * numa parede, o Pedro sai correndo com o embalo; o pulo também tira ele dali.
   */
  private rideSlide(ride: SlideRide, seconds: number, input: InputSnapshot): void {
    const { ramp } = ride;
    const body = this.body;
    const x = centerX(body);
    const runX = ramp.bottomX - ramp.topX;
    const runY = ramp.bottomY - ramp.topY;
    const length = Math.hypot(runX, runY);

    ride.speed = Math.min(SLIDE_PHYSICS.maxSpeed, ride.speed + SLIDE_PHYSICS.acceleration * seconds);
    body.vx = (ride.speed * runX) / length;

    if (input.jumpPressed) {
      this.stopSliding();
      this.jump(this.jumpVelocity());
      this.mode = 'JUMP';
      return;
    }

    if (x >= ramp.bottomX || body.blockedLeft || body.blockedRight) {
      this.stopSliding();
      body.vy = 0;
      this.mode = 'RUN';
      return;
    }

    body.y = rampSurfaceY(ramp, x) - body.height;
    body.vy = (ride.speed * runY) / length;
    this.mode = 'SLIDE';
  }

  private stopSliding(): void {
    this.slideRide = null;
    this.body.hasGravity = true;
  }

  /** Os trajes não se somam: o novo toma o lugar do outro. */
  private dropOtherSuits(kept: PowerUpKind): void {
    for (const suit of SUIT_POWER_UPS) {
      if (suit !== kept && this.protections.delete(suit)) {
        this.host.onPowerUpEnded(suit);
      }
    }
  }

  /**
   * Cogumelo Gato: no ar e empurrando uma parede, o herói sobe por ela enquanto
   * durar o fôlego; o pulo grudado na parede o lança para o outro lado.
   * Verdadeiro quando a parede cuidou do movimento deste passo.
   */
  private climbWall(deltaMs: number, input: InputSnapshot, grounded: boolean): boolean {
    const wallSide = this.pushedWallSide(input);

    if (grounded || wallSide === 0 || !this.protections.has('cat-mushroom')) {
      return false;
    }

    if (input.jumpPressed) {
      this.jump(this.jumpVelocity() * CAT_SUIT_PHYSICS.wallJumpMultiplier);
      this.body.vx = -wallSide * CAT_SUIT_PHYSICS.wallJumpPush;
      this.facing = wallSide === 1 ? -1 : 1;
      this.host.effects.burst('dust', centerX(this.body) + wallSide * (this.body.width / 2), this.body.y + this.body.height / 2, 6);

      return true;
    }

    if (this.climbTimeLeftMs <= 0) {
      return false;
    }

    this.climbTimeLeftMs -= deltaMs;
    this.body.vy = -CAT_SUIT_PHYSICS.climbSpeed;
    this.climbing = true;

    return true;
  }

  /**
   * Corrente de Subir: segurando o pulo, sobe; soltando, escorrega devagar. No
   * último elo, um pulinho leva o herói para cima do chão do lado. Pular
   * apertando para um lado solta da corrente. Qualquer herói sobe, sem poder
   * nenhum. Verdadeiro quando a corrente cuidou do movimento deste passo.
   */
  private climbChain(now: number, input: InputSnapshot, grounded: boolean, grip: ClimbChainGrip): boolean {
    const isPushingSideways = input.left !== input.right;

    if (input.jumpPressed && isPushingSideways) {
      this.jump(this.jumpVelocity() * CLIMB_CHAIN.jumpOffMultiplier);
      this.host.effects.burst('dust', centerX(this.body), this.body.y + this.body.height / 2, 4);

      return true;
    }

    // Parado no chão e sem apertar o pulo, a corrente é só enfeite: o herói anda normalmente.
    if (grounded && !input.jumpHeld) {
      return false;
    }

    const body = this.body;

    this.onClimbChain = true;
    this.climbing = true;
    this.hasUsedDoubleJump = false;
    this.lastGroundedAt = now;
    this.body.riding = null;

    if (!isPushingSideways) {
      body.vx = (grip.x - centerX(body)) * CLIMB_CHAIN.centeringSpeed;
    }

    if (!input.jumpHeld) {
      body.vy = Math.min(body.vy, CLIMB_CHAIN.slideSpeed);
      this.isJumpCut = true;

      return true;
    }

    const hop = this.jumpVelocity() * CLIMB_CHAIN.topHopMultiplier;

    if (grip.isAtTop && body.vy > -hop * 0.6) {
      // O último elo: um pulinho para o herói chegar em cima do chão do lado.
      this.jump(hop);
      this.isJumpCut = true;

      return true;
    }

    body.vy = Math.min(body.vy, -CLIMB_CHAIN.climbSpeed);
    this.isJumpCut = true;

    return true;
  }

  /** Para que lado o herói empurra uma parede encostada: 1 direita, -1 esquerda, 0 nenhum. */
  private pushedWallSide(input: InputSnapshot): -1 | 0 | 1 {
    if (input.right && this.body.blockedRight) {
      return 1;
    }

    if (input.left && this.body.blockedLeft) {
      return -1;
    }

    return 0;
  }

  /** Cogumelo Folha: caindo com o pulo apertado, a queda fica lenta como a de uma folha. */
  private glide(input: InputSnapshot, grounded: boolean): void {
    if (grounded || !input.jumpHeld || this.body.vy <= 0 || !this.protections.has('leaf-mushroom')) {
      return;
    }

    this.gliding = true;
    this.body.maxFallSpeed = LEAF_SUIT_PHYSICS.glideFallSpeed;
    this.body.vy = Math.min(this.body.vy, LEAF_SUIT_PHYSICS.glideFallSpeed);
  }

  /**
   * Folha do Guaxinim: no ar e segurando o pulo, o herói sobe voando enquanto
   * durar o fôlego. O voo só assume quando o pulo já perdeu força, então
   * segurar o botão desde o chão emenda pulo e voo sem encurtar o pulo.
   * Verdadeiro quando o voo cuidou do movimento deste passo.
   */
  private fly(now: number, deltaMs: number, input: InputSnapshot, grounded: boolean): boolean {
    const isPastCoyoteTime = now - this.lastGroundedAt > PLAYER_PHYSICS.coyoteTimeMs;
    const isRisingFasterThanFlight = this.body.vy < -RACCOON_SUIT_PHYSICS.flySpeed;

    if (
      grounded ||
      !isPastCoyoteTime ||
      !input.jumpHeld ||
      isRisingFasterThanFlight ||
      this.flightTimeLeftMs <= 0 ||
      !this.protections.has('raccoon-leaf')
    ) {
      return false;
    }

    this.flightTimeLeftMs -= deltaMs;
    this.body.vy = -RACCOON_SUIT_PHYSICS.flySpeed;
    this.body.riding = null;
    this.flying = true;

    return true;
  }

  /**
   * Chapéu de Voar: no ar e segurando o pulo, o herói sobe sem fôlego que
   * acabe, enquanto o chapéu durar; soltando o pulo, ele plana. Como na Folha
   * do Guaxinim, o voo só assume quando o pulo já perdeu força. Verdadeiro
   * quando o voo cuidou do movimento deste passo.
   */
  private soar(now: number, input: InputSnapshot, grounded: boolean): boolean {
    if (grounded || !this.timedPowerUps.has('wing-cap') || now - this.lastGroundedAt <= PLAYER_PHYSICS.coyoteTimeMs) {
      return false;
    }

    if (!input.jumpHeld) {
      if (this.body.vy > 0) {
        this.gliding = true;
        this.body.maxFallSpeed = WING_CAP_PHYSICS.glideFallSpeed;
        this.body.vy = Math.min(this.body.vy, WING_CAP_PHYSICS.glideFallSpeed);
      }

      return false;
    }

    if (this.body.vy < -WING_CAP_PHYSICS.flySpeed) {
      return false;
    }

    this.body.vy = -WING_CAP_PHYSICS.flySpeed;
    this.body.riding = null;
    this.flying = true;

    return true;
  }

  /** Cogumelo de Voar: caindo com o pulo apertado, a hélice gira e a queda fica lenta. */
  private spinDown(input: InputSnapshot, grounded: boolean): void {
    if (grounded || !input.jumpHeld || this.body.vy <= 0 || !this.protections.has('propeller-mushroom')) {
      return;
    }

    this.spinningDown = true;
    this.body.maxFallSpeed = PROPELLER_SUIT_PHYSICS.spinFallSpeed;
    this.body.vy = Math.min(this.body.vy, PROPELLER_SUIT_PHYSICS.spinFallSpeed);
  }

  /**
   * A hélice recarrega no chão. Logo depois do lançamento o corpo ainda conta
   * como no chão por um passo: a recarga espera ele sair de verdade.
   */
  private rechargePropeller(now: number): void {
    if (now - this.propellerLaunchedAt > PLAYER_PHYSICS.coyoteTimeMs) {
      this.hasUsedPropeller = false;
    }
  }

  /**
   * Giga Cogumelo, Cogumelo Alto e Cogumelo de Encolher: a caixa de colisão
   * muda de tamanho com os pés no mesmo lugar. Encolher é sempre seguro: a
   * caixa menor fica dentro da maior, que já estava livre. Crescer só acontece
   * onde o corpo novo cabe — crescer dentro de um túnel prenderia o herói na
   * parede. Por isso o herói pequenininho que fica sem o cogumelo dentro de um
   * buraquinho continua pequeno até sair dele. Se uma porta ou o checkpoint
   * levar o herói crescido para um lugar apertado, ele volta ao tamanho normal
   * até ter espaço de novo. Com o Giga e o Alto juntos, vale o gigante.
   */
  private fitBodySize(): void {
    const wanted = this.wantedBodyScale();
    const isGrown = this.isGiant || this.isTall;

    if (this.hasBodyScale(wanted)) {
      if (isGrown && !this.host.hasRoomFor(this.body)) {
        this.resizeBody(NORMAL_SCALE);
      }

      return;
    }

    if (this.fitsInsideBody(wanted) || this.host.hasRoomFor(this.areaWithScale(wanted))) {
      this.resizeBody(wanted);
    } else if (isGrown) {
      this.resizeBody(NORMAL_SCALE);
    } else if (this.isMini && this.host.hasRoomFor(this.areaWithScale(NORMAL_SCALE))) {
      // Cabe o tamanho normal, mas não o gigante pedido: cresce até onde dá.
      this.resizeBody(NORMAL_SCALE);
    }
  }

  /**
   * Agacha só com os pés no chão, fora da água e do escorregador. Agachar é
   * encolher, e por isso é sempre seguro; levantar precisa de espaço em cima:
   * debaixo de um teto baixo, o herói segue agachado até sair dali.
   */
  private updateCrouch(wantsToCrouch: boolean): void {
    const shouldCrouch = wantsToCrouch && this.isGrounded && !this.isInWater && !this.slideRide;

    if (shouldCrouch === this.crouching) {
      return;
    }

    if (!shouldCrouch && !this.host.hasRoomFor(this.areaWithScale(this.scale, false))) {
      return;
    }

    this.crouching = shouldCrouch;
    this.resizeBody(this.scale);
  }

  private wantedBodyScale(): BodyScale {
    if (this.timedPowerUps.has('giga-mushroom')) {
      return GIGA_SCALE;
    }

    if (this.timedPowerUps.has('tall-mushroom')) {
      return TALL_SCALE;
    }

    return this.timedPowerUps.has('mini-mushroom') ? MINI_SCALE : NORMAL_SCALE;
  }

  /** O tamanho cabe dentro da caixa de agora: é encolher, e não precisa procurar espaço. */
  private fitsInsideBody(scale: BodyScale): boolean {
    const area = this.areaWithScale(scale);

    return area.width <= this.body.width && area.height <= this.body.height;
  }

  private hasBodyScale(scale: BodyScale): boolean {
    const area = this.areaWithScale(scale);

    return this.body.width === area.width && this.body.height === area.height;
  }

  /** A caixa de colisão numa escala da normal, com os pés no mesmo ponto de agora. */
  private areaWithScale(scale: BodyScale, isCrouching: boolean = this.crouching): WorldArea {
    const width = PLAYER_PHYSICS.bodyWidth * scale.width;
    const height = PLAYER_PHYSICS.bodyHeight * scale.height * (isCrouching ? CROUCH_PHYSICS.heightScale : 1);

    return { x: centerX(this.body) - width / 2, y: bottom(this.body) - height, width, height };
  }

  private resizeBody(scale: BodyScale): void {
    const body = this.body;
    const area = this.areaWithScale(scale);

    // A posição anterior anda junto, para a tela não desenhar um salto entre os dois tamanhos.
    body.previousX += area.x - body.x;
    body.previousY += area.y - body.y;
    body.x = area.x;
    body.y = area.y;
    body.width = area.width;
    body.height = area.height;
    this.scale = scale;
  }

  /** Dentro da água a gravidade quase some e a queda fica lenta; ao entrar ou sair, espirra. */
  private handleWater(isInWater: boolean): void {
    if (isInWater !== this.isInWater) {
      this.host.effects.burst('bubble', centerX(this.body), isInWater ? bottom(this.body) : this.body.y, 10);
    }

    this.isInWater = isInWater;
    this.body.gravityScale = isInWater ? SWIM_PHYSICS.gravityScale : 1;
    this.body.maxFallSpeed = isInWater ? SWIM_PHYSICS.maxSinkSpeed : PLAYER_PHYSICS.maxFallSpeed;
  }

  /** Cada apertada de pulo é uma braçada; com a cabeça para fora, um salto para sair da água. */
  private handleSwim(input: InputSnapshot, isAtSurface: boolean): void {
    if (!input.jumpPressed) {
      return;
    }

    const stroke = SWIM_PHYSICS.strokeVelocity * (this.protections.has('penguin-suit') ? PENGUIN_SUIT_PHYSICS.strokeMultiplier : 1);
    const velocity = isAtSurface ? this.jumpVelocity() * SWIM_PHYSICS.leapMultiplier : stroke;

    this.jump(velocity);
    this.isJumpCut = true;
    this.host.effects.burst('bubble', centerX(this.body), this.body.y, 4);
  }

  private moveHorizontally(seconds: number, input: InputSnapshot, grounded: boolean, isOnIce: boolean): void {
    // Agachado de propósito, o herói não anda; preso agachado embaixo de um teto, ele anda para sair dali.
    const isHoldingCrouch = this.crouching && input.crouch;
    const direction = isHoldingCrouch ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const hasTurboMushroom = this.timedPowerUps.has('turbo-mushroom');
    const weakLegs = this.isTall ? TALL_MUSHROOM_PHYSICS.speedMultiplier : 1;
    const wingPush = !grounded && this.timedPowerUps.has('wing-cap') ? WING_CAP_PHYSICS.airSpeedMultiplier : 1;
    const baseSpeed = input.run ? PLAYER_PHYSICS.runSpeed : PLAYER_PHYSICS.walkSpeed;
    const topSpeed = baseSpeed * this.speedMultiplier() * this.swimSpeedMultiplier() * weakLegs * wingPush;

    let rate: number;

    if (direction !== 0) {
      const acceleration = grounded ? PLAYER_PHYSICS.groundAcceleration * (isOnIce ? 0.35 : 1) : PLAYER_PHYSICS.airAcceleration;

      rate = acceleration * (hasTurboMushroom ? TURBO_MUSHROOM_PHYSICS.accelerationMultiplier : 1);
    } else if (grounded) {
      const braking = isOnIce ? PLAYER_PHYSICS.iceDeceleration : PLAYER_PHYSICS.groundDeceleration;

      rate = braking * this.abilities.brakingMultiplier;
    } else {
      rate = PLAYER_PHYSICS.airAcceleration * 0.4;
    }

    this.body.vx = approach(this.body.vx, direction * topSpeed, rate * seconds);

    if (direction !== 0) {
      this.facing = direction > 0 ? 1 : -1;
    }
  }

  /** Cogumelo Reverso: a esquerda e a direita trocam de lugar; o resto dos botões fica igual. */
  private reverseControls(input: InputSnapshot): InputSnapshot {
    if (!this.timedPowerUps.has('reverse-mushroom')) {
      return input;
    }

    return { ...input, left: input.right, right: input.left };
  }

  /** Na água todo mundo nada devagar, menos o pinguim, que é dela. */
  private swimSpeedMultiplier(): number {
    if (!this.isInWater) {
      return 1;
    }

    return this.protections.has('penguin-suit') ? PENGUIN_SUIT_PHYSICS.swimSpeedMultiplier : SWIM_PHYSICS.speedMultiplier;
  }

  /** Os dois turbos não se somam: vale o mais forte, para o herói não sair voando da tela. */
  private speedMultiplier(): number {
    if (this.timedPowerUps.has('turbo-mushroom')) {
      return TURBO_MUSHROOM_PHYSICS.speedMultiplier;
    }

    return this.timedPowerUps.has('turbo') ? PLAYER_PHYSICS.turboMultiplier : 1;
  }

  private handleJump(now: number, input: InputSnapshot, grounded: boolean): void {
    if (input.jumpPressed) {
      this.lastJumpPressedAt = now;
    }

    const hasBufferedJump = now - this.lastJumpPressedAt <= PLAYER_PHYSICS.jumpBufferMs;
    const canGroundJump = grounded || now - this.lastGroundedAt <= PLAYER_PHYSICS.coyoteTimeMs;
    const velocityY = this.body.vy;

    if (hasBufferedJump && canGroundJump && velocityY >= -1) {
      this.jump(this.jumpVelocity());
      this.lastGroundedAt = Number.NEGATIVE_INFINITY;
      this.host.effects.burst('dust', centerX(this.body), bottom(this.body), 6);

      return;
    }

    if (input.jumpPressed && !canGroundJump && this.timedPowerUps.has('wings') && !this.hasUsedDoubleJump) {
      this.hasUsedDoubleJump = true;
      this.jump(this.jumpVelocity() * 0.92);
      this.host.effects.burst('poof', centerX(this.body), bottom(this.body), 8);

      return;
    }

    // Soltar o botão enquanto sobe corta o pulo: é o pulinho curto.
    if (!input.jumpHeld && !this.isJumpCut && velocityY < 0) {
      this.body.vy = velocityY * PLAYER_PHYSICS.jumpCutMultiplier;
      this.isJumpCut = true;
    }
  }

  private jump(velocity: number): void {
    this.body.vy = -velocity;
    this.body.riding = null;
    this.lastJumpPressedAt = Number.NEGATIVE_INFINITY;
    this.isJumpCut = false;
    this.host.playSound('jump');
  }

  private jumpVelocity(): number {
    const boost = this.timedPowerUps.has('super-jump') ? PLAYER_PHYSICS.superJumpMultiplier : 1;
    const weakMuscle = this.isTall ? TALL_MUSHROOM_PHYSICS.jumpMultiplier : 1;
    const lightBody = this.isMini ? MINI_MUSHROOM_PHYSICS.jumpMultiplier : 1;

    return PLAYER_PHYSICS.jumpVelocity * boost * weakMuscle * lightBody * this.abilities.jumpMultiplier;
  }

  private handleLanding(grounded: boolean): void {
    if (grounded && !this.wasGrounded && this.previousFallSpeed > DUST_LANDING_SPEED) {
      this.host.effects.burst('dust', centerX(this.body), bottom(this.body), 8);
    }
  }

  private kickUpDust(now: number, grounded: boolean): void {
    if (!grounded || Math.abs(this.body.vx) < RUN_DUST_SPEED || now - this.lastRunDustAt < RUN_DUST_INTERVAL_MS) {
      return;
    }

    this.lastRunDustAt = now;
    this.host.effects.burst('dust', centerX(this.body) - Math.sign(this.body.vx) * 10, bottom(this.body), 2);
  }

  /** Com o Cogumelo Turbo, faíscas ficam para trás enquanto o herói corre, no chão ou no ar. */
  private leaveTurboTrail(now: number): void {
    const isFastEnough = Math.abs(this.body.vx) >= TURBO_MUSHROOM_PHYSICS.trailMinSpeed;

    if (!this.timedPowerUps.has('turbo-mushroom') || !isFastEnough || now - this.lastTurboTrailAt < TURBO_MUSHROOM_PHYSICS.trailIntervalMs) {
      return;
    }

    this.lastTurboTrailAt = now;
    this.host.effects.burst('sparkle', centerX(this.body) - Math.sign(this.body.vx) * 16, this.body.y + this.body.height / 2, 2);
  }

  private updateMode(now: number, grounded: boolean): void {
    if (this.mode === 'HIT' && now < this.hitPoseUntil) {
      return;
    }

    if (!grounded) {
      this.mode = this.body.vy < 0 ? 'JUMP' : 'FALL';
    } else {
      this.mode = Math.abs(this.body.vx) > 20 ? 'RUN' : 'IDLE';
    }
  }

  private expirePowerUps(now: number): void {
    for (const [kind, expiresAt] of this.timedPowerUps) {
      if (now >= expiresAt) {
        this.timedPowerUps.delete(kind);
        this.host.onPowerUpEnded(kind);
      }
    }
  }
}

function approach(current: number, target: number, maxStep: number): number {
  if (current < target) {
    return Math.min(target, current + maxStep);
  }

  return Math.max(target, current - maxStep);
}
