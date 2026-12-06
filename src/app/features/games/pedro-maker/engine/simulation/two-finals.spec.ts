import { TILE_SIZE } from '../../config/physics.config';
import { DIFFICULTY_RULES } from '../../config/rules.config';
import { LevelBuilder } from '../../levels/level-builder';
import type { LevelBlueprint, PortalLook } from '../../models/level.model';
import type { GameSessionEvent } from '../../models/session.model';
import { IDLE_INPUT, type InputSnapshot } from '../input/input-snapshot';
import { GameSimulation, STEP_MS } from './game-simulation';

const META = { id: 'dois-finais', name: 'Dois finais', theme: 'vale', targetTimeSeconds: 60 } as const;
const SURFACE = 12;
const START_COLUMN = 20;

interface Harness {
  readonly simulation: GameSimulation;
  readonly events: GameSessionEvent[];
}

/** Chão reto com o herói no meio e um final de cada lado. */
function twoFinalsLevel(left: PortalLook = 'arch', right: PortalLook = 'arch'): LevelBlueprint {
  return new LevelBuilder(50, 15)
    .ground(0, 49, SURFACE)
    .add('start', START_COLUMN, SURFACE - 1)
    .add('portal', 6, SURFACE - 1, { portalLook: left })
    .add('portal', 34, SURFACE - 1, { portalLook: right })
    .build(META);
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

function isCompleted(harness: Harness): boolean {
  return harness.events.some((event) => event.type === 'completed');
}

function missingFinalTips(harness: Harness): number {
  return harness.events.filter((event) => event.type === 'mascot' && event.text.includes('Falta 1 final!')).length;
}

describe('Fase de dois finais do Pedro Maker', () => {
  it('passar pelo primeiro final não termina a fase e avisa que falta o outro', () => {
    const harness = start(twoFinalsLevel());
    const [left, right] = harness.simulation.triggers.portals;

    run(harness, 4, { left: true });
    run(harness, 2);

    expect(harness.simulation.isFinished).toBeFalse();
    expect(isCompleted(harness)).toBeFalse();
    expect(left?.isPassed).toBeTrue();
    expect(left?.isOpen).withContext('o final passado não aceita o herói de novo').toBeFalse();
    expect(right?.isPassed).toBeFalse();
    expect(missingFinalTips(harness)).toBe(1);
  });

  it('o segundo final termina a fase, em qualquer ordem', () => {
    const harness = start(twoFinalsLevel());

    run(harness, 4, { left: true });
    run(harness, 8, { right: true });
    run(harness, 3);

    expect(harness.simulation.isFinished).toBeTrue();
    expect(isCompleted(harness)).toBeTrue();
    expect(harness.simulation.triggers.finishedPortal).toBe(harness.simulation.triggers.portals[1] ?? null);
  });

  it('voltar ao final já passado não termina a fase nem repete o aviso', () => {
    const harness = start(twoFinalsLevel());

    run(harness, 4, { left: true });
    run(harness, 2, { right: true });
    run(harness, 2, { left: true });

    expect(harness.simulation.isFinished).toBeFalse();
    expect(missingFinalTips(harness)).toBe(1);
  });

  it('a comemoração segue o desenho do final que terminou a fase', () => {
    const harness = start(twoFinalsLevel('arch', 'flag'));

    run(harness, 4, { left: true });
    run(harness, 8, { right: true });

    expect(harness.simulation.triggers.finishedPortal?.look).toBe('flag');
    expect(harness.simulation.player.celebration?.toY).withContext('desce o mastro até o chão').toBe(SURFACE * TILE_SIZE);
  });

  it('com o chefão, só os finais que faltam fecham, e todos abrem quando ele cai', () => {
    const harness = start(twoFinalsLevel());
    const { triggers } = harness.simulation;
    const [left, right] = triggers.portals;

    run(harness, 4, { left: true });
    triggers.closePortals();

    expect(left?.isLocked).withContext('o final passado fica como estava').toBeFalse();
    expect(right?.isLocked).toBeTrue();

    triggers.openPortals(1000);

    expect(right?.isLocked).toBeFalse();
    expect(right?.isOpen).toBeTrue();
    expect(right?.openedAt).toBe(1000);
  });

  it('com um final só, encostar nele termina a fase como sempre', () => {
    const harness = start(
      new LevelBuilder(30, 15).ground(0, 29, SURFACE).add('start', 2, SURFACE - 1).add('portal', 10, SURFACE - 1).build(META),
    );

    run(harness, 4, { right: true });

    expect(harness.simulation.isFinished).toBeTrue();
    expect(missingFinalTips(harness)).toBe(0);
  });
});
