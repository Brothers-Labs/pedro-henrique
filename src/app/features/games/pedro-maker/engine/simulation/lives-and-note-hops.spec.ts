import { LIVES, TILE_SIZE } from '../../config/physics.config';
import { DIFFICULTY_RULES } from '../../config/rules.config';
import { LevelBuilder } from '../../levels/level-builder';
import type { LevelBlueprint, PowerUpKind } from '../../models/level.model';
import type { GameSessionEvent, HudState } from '../../models/session.model';
import { IDLE_INPUT, type InputSnapshot } from '../input/input-snapshot';
import { GameSimulation, STEP_MS } from './game-simulation';

const META = { id: 'teste-vidas', name: 'Teste', theme: 'vale', targetTimeSeconds: 60 } as const;
const SURFACE = 12;

interface Harness {
  readonly simulation: GameSimulation;
  readonly events: GameSessionEvent[];
}

function flatLevel(width = 40): LevelBuilder {
  return new LevelBuilder(width, 15).ground(0, width - 1, SURFACE).add('start', 2, SURFACE - 1).add('portal', width - 3, SURFACE - 1);
}

function start(blueprint: LevelBlueprint): Harness {
  const events: GameSessionEvent[] = [];
  const simulation = new GameSimulation({
    blueprint,
    hero: 'pedro',
    rules: DIFFICULTY_RULES.aventura,
    isTouch: false,
    listener: (event) => events.push(event),
  });

  simulation.announceReady();

  return { simulation, events };
}

function run(harness: Harness, seconds: number, input: Partial<InputSnapshot> = {}): void {
  const steps = Math.round((seconds * 1000) / STEP_MS);

  for (let step = 0; step < steps; step += 1) {
    harness.simulation.step({ ...IDLE_INPUT, ...input });
  }
}

function lastHud(events: readonly GameSessionEvent[]): HudState | undefined {
  return events.flatMap((event) => (event.type === 'hud' ? [event.hud] : [])).at(-1);
}

/** Leva o herói até a coluna, em cima do chão, para pegar o que estiver ali. */
function walkInto(harness: Harness, column: number): void {
  harness.simulation.player.placeFeetAt((column + 0.5) * TILE_SIZE, SURFACE * TILE_SIZE);
  run(harness, 0.1);
}

describe('Vidas do Pedro Maker', () => {
  it('começa com as vidas do começo no placar', () => {
    const harness = start(flatLevel().build(META));

    expect(lastHud(harness.events)?.lives).toBe(LIVES.starting);
  });

  it('a cada 100 moedas ganha uma vida, e o mascote comemora', () => {
    const harness = start(flatLevel().add('huge-coin', 6, SURFACE - 1).add('huge-coin', 10, SURFACE - 1).build(META));
    run(harness, 0.1);

    walkInto(harness, 6);
    expect(lastHud(harness.events)?.lives).withContext('50 moedas ainda não dão vida').toBe(LIVES.starting);

    walkInto(harness, 10);
    expect(lastHud(harness.events)?.coins).toBe(100);
    expect(lastHud(harness.events)?.lives).toBe(LIVES.starting + 1);
    expect(harness.events.some((event) => event.type === 'mascot' && event.text.includes('100 moedas'))).toBeTrue();
  });

  it('uma moeda que vale muitas centenas dá todas as vidas de uma vez, até o teto', () => {
    const harness = start(flatLevel().add('coin-1000', 6, SURFACE - 1).add('coin-1000000', 10, SURFACE - 1).build(META));
    run(harness, 0.1);

    walkInto(harness, 6);
    expect(lastHud(harness.events)?.lives).toBe(LIVES.starting + 10);

    walkInto(harness, 10);
    expect(lastHud(harness.events)?.lives).toBe(LIVES.max);
  });

  it('o Cogumelo 1UP dá uma vida a mais', () => {
    const harness = start(flatLevel().add('power-up', 6, SURFACE - 1, { powerUp: 'extra-life-mushroom' }).build(META));
    run(harness, 0.1);

    walkInto(harness, 6);

    expect(lastHud(harness.events)?.lives).toBe(LIVES.starting + 1);
  });

  it('cair sem corações gasta uma vida, mostrada antes do aviso de derrota', () => {
    const harness = start(flatLevel().row('lava', 4, SURFACE, 30).build(META));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      run(harness, 1.5, { right: true });
    }

    run(harness, 1);

    const defeatAt = harness.events.findIndex((event) => event.type === 'defeated');
    const hudBefore = harness.events
      .slice(0, defeatAt)
      .flatMap((event) => (event.type === 'hud' ? [event.hud] : []))
      .at(-1);

    expect(defeatAt).toBeGreaterThan(0);
    expect(hudBefore?.lives).toBe(LIVES.starting - 1);

    harness.simulation.retryFromCheckpoint();

    expect(lastHud(harness.events)?.lives).withContext('voltar ao checkpoint não devolve a vida').toBe(LIVES.starting - 1);
  });
});

describe('Cogumelos no bloco musical', () => {
  const NOTE_COLUMN = 20;

  function levelWith(powerUp: PowerUpKind, hasNote: boolean): LevelBlueprint {
    const builder = flatLevel().add('power-up', NOTE_COLUMN, SURFACE - 2, { powerUp });

    return (hasNote ? builder.add('note', NOTE_COLUMN, SURFACE - 1) : builder.add('stone', NOTE_COLUMN, SURFACE - 1)).build(META);
  }

  /** Altura do item mais alta (menor `y`) durante `seconds`, com o herói longe. */
  function highestY(harness: Harness, seconds: number): { readonly restY: number; readonly highest: number } {
    const item = harness.simulation.collectibles.items.find((candidate) => candidate.kind === 'power-up');

    if (!item) {
      throw new Error('O teste esperava o cogumelo na fase.');
    }

    const restY = item.y;
    let highest = restY;

    for (let step = 0; step < Math.round((seconds * 1000) / STEP_MS); step += 1) {
      harness.simulation.step(IDLE_INPUT);
      highest = Math.min(highest, item.y);
    }

    return { restY, highest };
  }

  const notesOf = (harness: Harness): number => harness.events.filter((event) => event.type === 'note').length;

  it('o cogumelo quica no bloco musical sem parar, tocando a nota a cada pulo', () => {
    const harness = start(levelWith('mushroom', true));
    const { restY, highest } = highestY(harness, 2);

    expect(restY - highest).toBeGreaterThan(TILE_SIZE);
    expect(notesOf(harness)).toBeGreaterThan(1);
  });

  it('todo cogumelo quica, até o Cogumelo 1UP', () => {
    const harness = start(levelWith('extra-life-mushroom', true));
    const { restY, highest } = highestY(harness, 1);

    expect(highest).toBeLessThan(restY);
  });

  it('a flor não é cogumelo: fica parada em cima do bloco musical', () => {
    const harness = start(levelWith('fire-flower', true));
    const { restY, highest } = highestY(harness, 1);

    expect(highest).toBe(restY);
    expect(notesOf(harness)).toBe(0);
  });

  it('fora do bloco musical, o cogumelo fica parado', () => {
    const harness = start(levelWith('mushroom', false));
    const { restY, highest } = highestY(harness, 1);

    expect(highest).toBe(restY);
  });
});
