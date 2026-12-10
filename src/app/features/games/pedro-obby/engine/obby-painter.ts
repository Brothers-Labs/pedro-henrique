import type { CoursePlatform, ObbyCourse, PlatformKind } from '../models/obby.model';
import { AVATAR_GRID_WIDTH, type AvatarRect } from '../rules/avatar-parts';
import { checkpointsOf, COIN_SIZE, PLAYER_HEIGHT, PLAYER_WIDTH, platformRectAt, type RunState } from '../rules/obby-run';

/** O pedaço do percurso que aparece na tela: onde começa e quantos pixels tem cada bloco. */
export interface ObbyView {
  readonly left: number;
  readonly top: number;
  readonly scale: number;
}

/** Blocos visíveis na altura e, no mínimo, na largura (celular em pé). */
const VIEW_ROWS = 12;
const MIN_VIEW_COLUMNS = 14;
/** O ponto mais baixo que a câmera mostra: um pouco abaixo da lava. */
const VIEW_BOTTOM = 13.5;
const VIEW_TOP = -6;
/** O crachá fica um pouco acima da cabeça, para não cobrir o chapéu. */
const TAG_GAP = 0.45;

const INK = '#2a2350';

const PLATFORM_COLORS: Readonly<Record<PlatformKind, { readonly top: string; readonly body: string }>> = {
  ground: { top: '#5ccf6b', body: '#9b6a3f' },
  lava: { top: '#ffb13d', body: '#e8473d' },
  moving: { top: '#7fb6ff', body: '#3d7be8' },
  bounce: { top: '#ff9ccc', body: '#ff5fa2' },
  checkpoint: { top: '#d8d8e8', body: '#8c8ca6' },
  finish: { top: '#ffffff', body: '#2a2350' },
};

/** A câmera segue o boneco, sem mostrar muito acima do céu nem abaixo da lava. */
export function computeView(run: RunState, width: number, height: number): ObbyView {
  const scale = Math.max(1, Math.min(height / VIEW_ROWS, width / MIN_VIEW_COLUMNS));
  const columns = width / scale;
  const rows = height / scale;
  const desiredTop = run.y + PLAYER_HEIGHT / 2 - rows / 2;
  const top = Math.max(VIEW_TOP, Math.min(desiredTop, VIEW_BOTTOM - rows));

  return { left: run.x + PLAYER_WIDTH / 2 - columns / 2, top, scale };
}

/** Onde fica, em pixels, o alto da cabeça do boneco: o crachá com o nome e o balão vão ali. */
export function headAnchor(run: RunState, view: ObbyView): { readonly x: number; readonly y: number } {
  return {
    x: (run.x + PLAYER_WIDTH / 2 - view.left) * view.scale,
    y: (run.y - TAG_GAP - view.top) * view.scale,
  };
}

export interface PaintInput {
  readonly run: RunState;
  readonly course: ObbyCourse;
  /** As peças do boneco, montadas uma vez por partida com vatarParts. */
  readonly avatar: readonly AvatarRect[];
  readonly view: ObbyView;
  readonly width: number;
  readonly height: number;
}

export function paintObby(context: CanvasRenderingContext2D, input: PaintInput): void {
  const { run, course, view, width, height } = input;

  paintSky(context, width, height);

  const reached = reachedCheckpoints(run, course);

  for (const platform of course.platforms) {
    paintPlatform(context, platform, view, run.timeSeconds, reached.has(platform.id));
  }

  for (const coin of course.coins) {
    if (!run.collectedCoinIds.includes(coin.id)) {
      paintCoin(context, coin.x, coin.y, view, run.timeSeconds);
    }
  }

  paintAvatar(context, input.avatar, run, view);
}

function reachedCheckpoints(run: RunState, course: ObbyCourse): ReadonlySet<string> {
  const checkpoints = checkpointsOf(course);
  const lastIndex = checkpoints.findIndex((platform) => platform.id === run.checkpointId);

  return new Set(checkpoints.slice(0, lastIndex + 1).map((platform) => platform.id));
}

function paintSky(context: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#8fd6ff');
  sky.addColorStop(1, '#e6f6ff');
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);
}

function paintPlatform(
  context: CanvasRenderingContext2D,
  platform: CoursePlatform,
  view: ObbyView,
  time: number,
  isReached: boolean,
): void {
  const rect = platformRectAt(platform, time);
  const x = (rect.x - view.left) * view.scale;
  const y = (rect.y - view.top) * view.scale;
  const width = rect.width * view.scale;
  const height = rect.height * view.scale;
  const colors = PLATFORM_COLORS[platform.kind];

  if (x + width < 0 || x > context.canvas.width) {
    return;
  }

  context.fillStyle = colors.body;
  context.fillRect(x, y, width, height);

  if (platform.kind === 'lava') {
    paintLavaWaves(context, x, y, width, view.scale, time);
  } else if (platform.kind === 'finish') {
    paintCheckers(context, x, y, width, height, view.scale);
  } else {
    context.fillStyle = colors.top;
    context.fillRect(x, y, width, Math.min(height, view.scale * 0.25));
  }

  context.lineWidth = Math.max(2, view.scale * 0.06);
  context.strokeStyle = INK;
  context.strokeRect(x, y, width, height);

  if (platform.kind === 'checkpoint') {
    paintFlag(context, x + width / 2, y, view.scale, isReached ? '#5ccf6b' : '#ffffff');
  } else if (platform.kind === 'finish') {
    paintEmoji(context, '🏆', x + width / 2, y - view.scale * 0.9, view.scale * 1.4);
  } else if (platform.kind === 'bounce') {
    paintEmoji(context, '⏫', x + width / 2, y + height / 2, view.scale * 0.7);
  }
}

function paintLavaWaves(context: CanvasRenderingContext2D, x: number, y: number, width: number, scale: number, time: number): void {
  context.fillStyle = PLATFORM_COLORS.lava.top;
  context.beginPath();
  context.moveTo(x, y + scale * 0.3);

  for (let offset = 0; offset <= width; offset += scale / 4) {
    const wave = Math.sin(offset / scale * 3 + time * 4) * scale * 0.08;
    context.lineTo(x + offset, y + scale * 0.12 + wave);
  }

  context.lineTo(x + width, y + scale * 0.3);
  context.closePath();
  context.fill();
}

function paintCheckers(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, scale: number): void {
  const size = scale / 2;

  context.fillStyle = '#ffffff';

  for (let column = 0; column * size < width; column += 1) {
    for (let row = 0; row * size < height; row += 1) {
      if ((column + row) % 2 === 0) {
        context.fillRect(x + column * size, y + row * size, Math.min(size, width - column * size), Math.min(size, height - row * size));
      }
    }
  }
}

function paintFlag(context: CanvasRenderingContext2D, x: number, groundY: number, scale: number, color: string): void {
  const poleTop = groundY - scale * 2;

  context.fillStyle = INK;
  context.fillRect(x - scale * 0.05, poleTop, scale * 0.1, scale * 2);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(x + scale * 0.05, poleTop);
  context.lineTo(x + scale * 0.9, poleTop + scale * 0.35);
  context.lineTo(x + scale * 0.05, poleTop + scale * 0.7);
  context.closePath();
  context.fill();
  context.lineWidth = Math.max(1.5, scale * 0.04);
  context.strokeStyle = INK;
  context.stroke();
}

function paintCoin(context: CanvasRenderingContext2D, coinX: number, coinY: number, view: ObbyView, time: number): void {
  const x = (coinX - view.left) * view.scale;
  const y = (coinY - view.top) * view.scale + Math.sin(time * 3 + coinX) * view.scale * 0.06;
  const radius = (COIN_SIZE / 2) * view.scale;

  context.fillStyle = '#ffcf3f';
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.lineWidth = Math.max(1.5, view.scale * 0.05);
  context.strokeStyle = '#b07d00';
  context.stroke();
  context.fillStyle = '#8a5a00';
  context.font = `800 ${Math.round(radius * 1.2)}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('P', x, y + radius * 0.05);
}

function paintEmoji(context: CanvasRenderingContext2D, emoji: string, x: number, y: number, size: number): void {
  context.font = `${Math.round(size)}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(emoji, x, y);
}

/** O mesmo boneco do SVG das telas, virado para o lado em que anda. */
function paintAvatar(context: CanvasRenderingContext2D, avatar: readonly AvatarRect[], run: RunState, view: ObbyView): void {
  const unit = (PLAYER_WIDTH * view.scale) / AVATAR_GRID_WIDTH;
  const left = (run.x - view.left) * view.scale;
  const top = (run.y - view.top) * view.scale;

  context.save();
  context.translate(run.facing === 1 ? left : left + PLAYER_WIDTH * view.scale, top);
  context.scale(run.facing === 1 ? unit : -unit, unit);
  context.lineWidth = 0.35;
  context.lineJoin = 'round';
  context.strokeStyle = INK;

  for (const part of avatar) {
    context.fillStyle = part.color;
    context.fillRect(part.x, part.y, part.width, part.height);
    context.strokeRect(part.x, part.y, part.width, part.height);
  }

  context.restore();
}
