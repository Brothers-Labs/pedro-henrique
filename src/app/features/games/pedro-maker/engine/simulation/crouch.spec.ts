import { CROUCH_PHYSICS, PLAYER_PHYSICS, TILE_SIZE } from '../../config/physics.config';
import { DIFFICULTY_RULES } from '../../config/rules.config';
import { LevelBuilder } from '../../levels/level-builder';
import type { LevelBlueprint } from '../../models/level.model';
import { IDLE_INPUT, type InputSnapshot } from '../input/input-snapshot';
import { GameSimulation, STEP_MS } from './game-simulation';
import { bottom, centerX } from './physics-body';
import { COLLISION } from './tile-grid';

const META = { id: 'agachar', name: 'Agachar', theme: 'vale', targetTimeSeconds: 60 } as const;
const SURFACE = 12;
const CROUCHED_HEIGHT = PLAYER_PHYSICS.bodyHeight * CROUCH_PHYSICS.heightScale;

function flatLevel(): LevelBlueprint {
  return new LevelBuilder(40, 15).ground(0, 39, SURFACE).add('start', 4, SURFACE - 1).add('portal', 37, SURFACE - 1).build(META);
}

function start(blueprint: LevelBlueprint): GameSimulation {
  const simulation = new GameSimulation({
    blueprint,
    hero: 'pedro',
    rules: DIFFICULTY_RULES.aventura,
    isTouch: false,
    listener: () => undefined,
  });

  simulation.announceReady();

  return simulation;
}

function run(simulation: GameSimulation, seconds: number, input: Partial<InputSnapshot> = {}): void {
  const steps = Math.round((seconds * 1000) / STEP_MS);

  for (let step = 0; step < steps; step += 1) {
    simulation.step({ ...IDLE_INPUT, ...input });
  }
}

describe('Agachar no Pedro Maker', () => {
  it('fica mais baixo enquanto a tecla estiver apertada, com os pés no mesmo lugar', () => {
    const simulation = start(flatLevel());
    run(simulation, 0.3);
    const feet = bottom(simulation.player.body);

    run(simulation, 0.2, { crouch: true });

    expect(simulation.player.isCrouching).toBeTrue();
    expect(simulation.player.body.height).toBeCloseTo(CROUCHED_HEIGHT);
    expect(bottom(simulation.player.body)).toBeCloseTo(feet);

    run(simulation, 0.2);

    expect(simulation.player.isCrouching).toBeFalse();
    expect(simulation.player.body.height).toBe(PLAYER_PHYSICS.bodyHeight);
  });

  it('agachado, não anda nem corre', () => {
    const simulation = start(flatLevel());
    run(simulation, 0.3);
    const startX = centerX(simulation.player.body);

    run(simulation, 0.6, { crouch: true, right: true, run: true });

    expect(centerX(simulation.player.body)).toBeCloseTo(startX, 0);
  });

  it('no ar não agacha', () => {
    const simulation = start(flatLevel());
    run(simulation, 0.3);

    simulation.step({ ...IDLE_INPUT, jumpHeld: true, jumpPressed: true });
    run(simulation, 0.1, { jumpHeld: true, crouch: true });

    expect(simulation.player.isGrounded).toBeFalse();
    expect(simulation.player.isCrouching).toBeFalse();
  });

  it('embaixo de um teto baixo, segue agachado e anda para sair dali', () => {
    const simulation = start(flatLevel());
    run(simulation, 0.3);
    run(simulation, 0.2, { crouch: true });

    const column = Math.floor(centerX(simulation.player.body) / TILE_SIZE);

    // Um teto logo acima da cabeça agachada: em pé, o herói não cabe.
    simulation.grid.setCollision(column, SURFACE - 2, COLLISION.solid);
    run(simulation, 0.2);

    expect(simulation.player.isCrouching).toBeTrue();

    run(simulation, 0.8, { right: true });

    expect(Math.floor(centerX(simulation.player.body) / TILE_SIZE)).toBeGreaterThan(column);
    expect(simulation.player.isCrouching).toBeFalse();
  });
});
