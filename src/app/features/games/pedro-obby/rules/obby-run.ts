import type { CoursePlatform, ObbyCourse } from '../models/obby.model';

export const PLAYER_WIDTH = 1;
export const PLAYER_HEIGHT = 1.5;
export const COIN_SIZE = 0.6;

/**
 * Física do obby em blocos por segundo.
 *
 * O pulo comum sobe quase 3 blocos e alcança 5 de distância; o pula-pula
 * sobe mais de 6. A queda mais rápida anda menos que a peça mais fina por
 * passo, então ninguém atravessa plataforma.
 */
export const RUN_PHYSICS = {
  stepSeconds: 1 / 60,
  gravity: 40,
  jumpSpeed: 15,
  bounceSpeed: 23,
  moveSpeed: 7,
  maxFallSpeed: 22,
  /** Um tiquinho de tempo para pular logo depois de sair da beirada. */
  coyoteSeconds: 0.1,
} as const;

export interface RunControls {
  readonly left: boolean;
  readonly right: boolean;
  readonly jump: boolean;
}

export type RunEvent = 'jump' | 'bounce' | 'coin' | 'lava' | 'fall' | 'checkpoint' | 'finish';

export interface RunState {
  readonly timeSeconds: number;
  /** Canto de cima à esquerda do boneco. */
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
  readonly facing: 1 | -1;
  /** A peça em que o boneco está pisando, ou `null` no ar. */
  readonly groundId: string | null;
  readonly groundedAt: number | null;
  /** A última bandeira alcançada; `null` é o começo. */
  readonly checkpointId: string | null;
  readonly collectedCoinIds: readonly string[];
  readonly falls: number;
  readonly finishedAt: number | null;
}

export interface StepResult {
  readonly run: RunState;
  readonly events: readonly RunEvent[];
}

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function startRun(course: ObbyCourse): RunState {
  return {
    timeSeconds: 0,
    x: course.spawn.x,
    y: course.spawn.y,
    vx: 0,
    vy: 0,
    facing: 1,
    groundId: null,
    groundedAt: null,
    checkpointId: null,
    collectedCoinIds: [],
    falls: 0,
    finishedAt: null,
  };
}

/** Onde a peça está naquele instante: as que mexem vão e voltam suavemente. */
export function platformRectAt(platform: CoursePlatform, timeSeconds: number): Rect {
  const motion = platform.motion;

  if (!motion) {
    return platform;
  }

  const progress = (1 - Math.cos((2 * Math.PI * timeSeconds) / motion.periodSeconds)) / 2;

  return {
    x: platform.x + motion.dx * progress,
    y: platform.y + motion.dy * progress,
    width: platform.width,
    height: platform.height,
  };
}

/** As bandeiras na ordem do percurso. */
export function checkpointsOf(course: ObbyCourse): readonly CoursePlatform[] {
  return course.platforms.filter((platform) => platform.kind === 'checkpoint');
}

/** Em qual etapa o boneco está: zero antes da primeira bandeira. */
export function currentStageIndex(run: RunState, course: ObbyCourse): number {
  if (run.checkpointId === null) {
    return 0;
  }

  return checkpointsOf(course).findIndex((platform) => platform.id === run.checkpointId) + 1;
}

/**
 * Um passo de física.
 *
 * Primeiro o boneco anda com a peça em que está pisando, depois anda no eixo
 * x e por último no y, para deslizar pela parede em vez de grudar nela.
 */
export function stepRun(run: RunState, controls: RunControls, course: ObbyCourse): StepResult {
  if (run.finishedAt !== null) {
    return { run, events: [] };
  }

  const events: RunEvent[] = [];
  const dt = RUN_PHYSICS.stepSeconds;
  const time = run.timeSeconds + dt;
  const solids = course.platforms.filter((platform) => platform.kind !== 'lava');
  let { x, y, vy, facing, groundedAt } = run;

  const riding = run.groundId ? solids.find((platform) => platform.id === run.groundId) : undefined;

  if (riding?.motion) {
    const before = platformRectAt(riding, run.timeSeconds);
    const after = platformRectAt(riding, time);
    x += after.x - before.x;
    y += after.y - before.y;
  }

  const direction = Number(controls.right) - Number(controls.left);
  const vx = direction * RUN_PHYSICS.moveSpeed;
  facing = direction === 0 ? facing : direction > 0 ? 1 : -1;

  const canJump = groundedAt !== null && run.timeSeconds - groundedAt <= RUN_PHYSICS.coyoteSeconds && vy >= 0;

  if (controls.jump && canJump) {
    vy = -RUN_PHYSICS.jumpSpeed;
    groundedAt = null;
    events.push('jump');
  }

  vy = Math.min(RUN_PHYSICS.maxFallSpeed, vy + RUN_PHYSICS.gravity * dt);

  x += vx * dt;

  for (const platform of solids) {
    const rect = platformRectAt(platform, time);

    if (overlaps({ x, y, width: PLAYER_WIDTH, height: PLAYER_HEIGHT }, rect)) {
      x = vx > 0 ? rect.x - PLAYER_WIDTH : vx < 0 ? rect.x + rect.width : x;
    }
  }

  y += vy * dt;
  let landedOn: CoursePlatform | null = null;

  for (const platform of solids) {
    const rect = platformRectAt(platform, time);

    if (!overlaps({ x, y, width: PLAYER_WIDTH, height: PLAYER_HEIGHT }, rect)) {
      continue;
    }

    if (vy > 0) {
      y = rect.y - PLAYER_HEIGHT;
      landedOn = preferBounce(landedOn, platform);
    } else {
      y = rect.y + rect.height;
    }

    vy = 0;
  }

  let checkpointId = run.checkpointId;
  let finishedAt: number | null = null;
  let groundId: string | null = null;

  if (landedOn) {
    groundId = landedOn.id;
    groundedAt = time;

    if (landedOn.kind === 'bounce') {
      vy = -RUN_PHYSICS.bounceSpeed;
      groundId = null;
      groundedAt = null;
      events.push('bounce');
    } else if (landedOn.kind === 'checkpoint' && isLaterCheckpoint(course, checkpointId, landedOn.id)) {
      checkpointId = landedOn.id;
      events.push('checkpoint');
    } else if (landedOn.kind === 'finish') {
      finishedAt = time;
      events.push('finish');
    }
  }

  const body: Rect = { x, y, width: PLAYER_WIDTH, height: PLAYER_HEIGHT };
  const newCoins = course.coins.filter((coin) => !run.collectedCoinIds.includes(coin.id) && overlaps(body, coinRect(coin)));
  const collectedCoinIds = newCoins.length > 0 ? [...run.collectedCoinIds, ...newCoins.map((coin) => coin.id)] : run.collectedCoinIds;
  newCoins.forEach(() => events.push('coin'));

  const next: RunState = { ...run, timeSeconds: time, x, y, vx, vy, facing, groundId, groundedAt, checkpointId, collectedCoinIds, finishedAt };
  const hazard = touchesLava(body, course, time) ? 'lava' : y > course.fallLimitY ? 'fall' : null;

  if (hazard && finishedAt === null) {
    events.push(hazard);

    return { run: respawn(next, course), events };
  }

  return { run: next, events };
}

/** Volta para a última bandeira, parado, e conta mais uma queda. */
export function respawn(run: RunState, course: ObbyCourse): RunState {
  const checkpoint = checkpointsOf(course).find((platform) => platform.id === run.checkpointId);
  const position = checkpoint
    ? { x: checkpoint.x + checkpoint.width / 2 - PLAYER_WIDTH / 2, y: checkpoint.y - PLAYER_HEIGHT }
    : course.spawn;

  return { ...run, x: position.x, y: position.y, vx: 0, vy: 0, groundId: null, groundedAt: null, falls: run.falls + 1 };
}

/** Pisando no pula-pula e no chão ao mesmo tempo, o pula-pula vence: a criança vê que pisou nele. */
function preferBounce(current: CoursePlatform | null, candidate: CoursePlatform): CoursePlatform {
  return current?.kind === 'bounce' ? current : candidate;
}

function isLaterCheckpoint(course: ObbyCourse, currentId: string | null, candidateId: string): boolean {
  const checkpoints = checkpointsOf(course);
  const currentIndex = checkpoints.findIndex((platform) => platform.id === currentId);

  return checkpoints.findIndex((platform) => platform.id === candidateId) > currentIndex;
}

function touchesLava(body: Rect, course: ObbyCourse, time: number): boolean {
  return course.platforms.some((platform) => platform.kind === 'lava' && overlaps(body, platformRectAt(platform, time)));
}

function coinRect(coin: { readonly x: number; readonly y: number }): Rect {
  return { x: coin.x - COIN_SIZE / 2, y: coin.y - COIN_SIZE / 2, width: COIN_SIZE, height: COIN_SIZE };
}

function overlaps(first: Rect, second: Rect): boolean {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}
