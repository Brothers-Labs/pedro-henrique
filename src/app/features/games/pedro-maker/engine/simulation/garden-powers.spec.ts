import { EDITOR_PIECES } from '../../config/object-catalog';
import { TILE_SIZE } from '../../config/physics.config';
import { DIFFICULTY_RULES } from '../../config/rules.config';
import { LevelBuilder } from '../../levels/level-builder';
import { sanitizeLevelObject } from '../../levels/level-validation';
import { WORLDS } from '../../levels/worlds.data';
import { FLOWER_COIN_TYPES, formatCoinTenths, type LevelBlueprint } from '../../models/level.model';
import type { GameSessionEvent, HudState } from '../../models/session.model';
import { IDLE_INPUT, type InputSnapshot } from '../input/input-snapshot';
import { coinValue } from './collectibles';
import { JUMPING_SEED, seedLanding, transformGroundAround } from './jumping-seed';
import { SINGING_PLANT_MELODY } from './singing-plants';
import type { Enemy } from './enemy';
import { GameSimulation, STEP_MS } from './game-simulation';
import { centerX, isAreaClear } from './physics-body';
import { TileGrid } from './tile-grid';

const META = { id: 'jardim', name: 'Jardim', theme: 'vale', targetTimeSeconds: 60 } as const;
const SURFACE = 12;
const GROUND_Y = SURFACE * TILE_SIZE;

interface Harness {
  readonly simulation: GameSimulation;
  readonly events: GameSessionEvent[];
}

function flatLevel(width = 40): LevelBuilder {
  return new LevelBuilder(width, 15).ground(0, width - 1, SURFACE).add('start', 2, SURFACE - 1).add('portal', width - 3, SURFACE - 1);
}

function start(blueprint: LevelBlueprint, bossDrawSeed?: number): Harness {
  const events: GameSessionEvent[] = [];
  const simulation = new GameSimulation({
    blueprint,
    hero: 'pedro',
    rules: DIFFICULTY_RULES.aventura,
    isTouch: false,
    listener: (event) => events.push(event),
    bossDrawSeed,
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

describe('Moedas Flor do Pedro Maker', () => {
  it('oferece a pequena, a média e a grande nos itens do editor', () => {
    const pieces = EDITOR_PIECES.filter((piece) => FLOWER_COIN_TYPES.some((type) => type === piece.type));

    expect(pieces.map((piece) => piece.label)).toEqual(['Moeda Flor Pequena', 'Moeda Flor Média', 'Moeda Flor Grande']);
    expect(pieces.every((piece) => piece.category === 'itens')).toBeTrue();
  });

  it('sobrevive à validação da fase salva', () => {
    for (const type of FLOWER_COIN_TYPES) {
      expect(sanitizeLevelObject({ id: type, type, x: 3, y: 4 }, 40, 15)?.type).toBe(type);
    }
  });

  it('soma 0,1, 1 e 10 no contador das moedas, junto com as comuns', () => {
    const harness = start(
      flatLevel()
        .add('coin', 4, SURFACE - 1)
        .add('flower-coin-small', 6, SURFACE - 1)
        .add('flower-coin-medium', 10, SURFACE - 1)
        .add('flower-coin-large', 14, SURFACE - 1)
        .build(META),
    );
    run(harness, 0.1);

    walkInto(harness, 4);
    walkInto(harness, 6);
    expect(lastHud(harness.events)).toEqual(jasmine.objectContaining({ coins: 1, coinFraction: 1 }));

    walkInto(harness, 10);
    walkInto(harness, 14);
    expect(lastHud(harness.events)).toEqual(jasmine.objectContaining({ coins: 12, coinFraction: 1 }));
    expect(harness.simulation.collectibles.items.length).toBe(0);
  });

  it('fecha uma moeda inteira a cada dez pequenas, sem erro de arredondamento', () => {
    const builder = flatLevel();

    for (let column = 4; column < 14; column += 1) {
      builder.add('flower-coin-small', column, SURFACE - 1);
    }

    const harness = start(builder.build(META));
    run(harness, 0.1);

    for (let column = 4; column < 14; column += 1) {
      walkInto(harness, column);
    }

    expect(lastHud(harness.events)).toEqual(jasmine.objectContaining({ coins: 1, coinFraction: 0 }));
  });

  it('dez Moedas Flor grandes fecham 100 moedas e dão a vida extra', () => {
    const harness = start(flatLevel().build(META));
    run(harness, 0.1);
    const livesBefore = lastHud(harness.events)?.lives ?? 0;

    for (let pickup = 0; pickup < 10; pickup += 1) {
      harness.simulation.collectibles.spawn('flower-coin-large', (6 + 0.5) * TILE_SIZE, (SURFACE - 0.5) * TILE_SIZE, {}, null);
      walkInto(harness, 6);
    }

    expect(lastHud(harness.events)?.coins).toBe(100);
    expect(lastHud(harness.events)?.lives).toBe(livesBefore + 1);
  });

  it('escreve os décimos com vírgula, como no placar', () => {
    expect(formatCoinTenths(0)).toBe('0');
    expect(formatCoinTenths(1)).toBe('0,1');
    expect(formatCoinTenths(123)).toBe('12,3');
    expect(formatCoinTenths(120)).toBe('12');
  });

  it('fica fora da meta de moedas das estrelas', () => {
    for (const type of FLOWER_COIN_TYPES) {
      expect(coinValue(type)).toBe(0);
    }
  });
});

describe('Semente Saltitante do Pedro Maker', () => {
  function seeds(harness: Harness): readonly { readonly x: number; readonly y: number }[] {
    return harness.simulation.collectibles.items.filter((item) => item.kind === 'jumping-seed');
  }

  it('está nos itens do editor', () => {
    expect(EDITOR_PIECES.find((piece) => piece.type === 'jumping-seed')?.label).toBe('Semente Saltitante');
  });

  it('foge duas vezes para outro chão perto e, na terceira, deixa pegar e dá moedas', () => {
    const harness = start(flatLevel().add('jumping-seed', 15, SURFACE - 1).build(META));
    run(harness, 0.1);

    let column = 15;

    for (let hop = 1; hop <= JUMPING_SEED.hopsBeforeCaught; hop += 1) {
      walkInto(harness, column);

      const [seed] = seeds(harness);
      const landed = Math.floor(seed.x / TILE_SIZE);

      expect(seeds(harness).length).withContext(`pulo ${hop}`).toBe(1);
      expect(Math.abs(landed - column)).toBeGreaterThanOrEqual(JUMPING_SEED.minHopCells);
      expect(Math.abs(landed - column)).toBeLessThanOrEqual(JUMPING_SEED.maxHopCells);
      expect(Math.floor(seed.y / TILE_SIZE)).withContext('pousa em cima do chão').toBe(SURFACE - 1);
      expect(lastHud(harness.events)?.coins).toBe(0);
      column = landed;
    }

    walkInto(harness, column);

    expect(seeds(harness).length).toBe(0);
    expect(lastHud(harness.events)?.coins).toBe(JUMPING_SEED.prizeCoins);
  });

  it('pega, transforma o chão ao lado do herói e avisa a tela para redesenhar', () => {
    const harness = start(flatLevel().add('jumping-seed', 15, SURFACE - 1).build(META));
    run(harness, 0.1);

    let caughtAt = 15;

    for (let touch = 0; touch <= JUMPING_SEED.hopsBeforeCaught && seeds(harness).length > 0; touch += 1) {
      caughtAt = Math.floor(seeds(harness)[0].x / TILE_SIZE);
      expect(harness.simulation.grid.materialAt(caughtAt, SURFACE)).withContext('antes de pegar').toBe('ground');
      walkInto(harness, caughtAt);
    }

    const { transformReachCells } = JUMPING_SEED;

    expect(seeds(harness).length).toBe(0);
    expect(harness.simulation.grid.materialAt(caughtAt - transformReachCells, SURFACE)).toBe('sand');
    expect(harness.simulation.grid.materialAt(caughtAt + transformReachCells, SURFACE)).toBe('sand');
    expect(harness.simulation.grid.materialAt(caughtAt + transformReachCells + 1, SURFACE)).withContext('longe fica igual').toBe('ground');
    expect(harness.simulation.grid.isSolidCell(caughtAt, SURFACE)).withContext('continua firme').toBeTrue();
    expect(harness.events.some((event) => event.type === 'mascot' && event.text === 'A semente mudou o chão!')).toBeTrue();
  });

  it('cada chão vira o próximo da roda, e o cano e as tábuas ficam como estão', () => {
    const blueprint = new LevelBuilder(12, 15)
      .add('ice', 4, SURFACE)
      .add('pipe', 5, SURFACE)
      .add('platform', 6, SURFACE)
      .add('rainbow-block', 7, SURFACE)
      .add('start', 1, SURFACE - 1)
      .add('portal', 10, SURFACE - 1)
      .build(META);
    const grid = TileGrid.fromBlueprint(blueprint);
    const span = transformGroundAround(grid, 5, SURFACE - 1);

    expect(grid.materialAt(4, SURFACE)).toBe('stone');
    expect(grid.materialAt(5, SURFACE)).toBe('pipe');
    expect(grid.materialAt(6, SURFACE)).toBe('platform');
    expect(grid.materialAt(7, SURFACE)).toBe('ground');
    expect(span).toEqual({
      fromCellX: 4,
      toCellX: 7,
      surfaceCells: [
        { cellX: 4, cellY: SURFACE },
        { cellX: 7, cellY: SURFACE },
      ],
    });
  });

  it('sem chão que saiba transformar, não muda nada', () => {
    const blueprint = new LevelBuilder(12, 15).add('pipe', 5, SURFACE).add('start', 1, SURFACE - 1).add('portal', 10, SURFACE - 1).build(META);
    const grid = TileGrid.fromBlueprint(blueprint);

    expect(transformGroundAround(grid, 5, SURFACE - 1)).toBeNull();
    expect(grid.materialAt(5, SURFACE)).toBe('pipe');
  });

  it('pula para o outro lado quando não há chão do lado sorteado', () => {
    const blueprint = new LevelBuilder(30, 15).ground(10, 29, SURFACE).add('start', 12, SURFACE - 1).add('portal', 27, SURFACE - 1).build(META);
    const grid = TileGrid.fromBlueprint(blueprint);
    const towardTheGap = { next: (): number => 0 };

    expect(seedLanding(grid, 12, SURFACE - 1, towardTheGap)).toEqual({ cellX: 15, cellY: SURFACE - 1 });
  });

  it('não pula quando não há chão perto, e aí já deixa pegar', () => {
    const blueprint = new LevelBuilder(30, 15).ground(10, 12, SURFACE).add('start', 11, SURFACE - 1).add('portal', 12, SURFACE - 1).build(META);
    const grid = TileGrid.fromBlueprint(blueprint);

    expect(seedLanding(grid, 11, SURFACE - 1, { next: (): number => 0.5 })).toBeNull();
  });
});

describe('Cogumelo Cereja de Elefante do Pedro Maker', () => {
  function levelWithElephant(): LevelBuilder {
    return flatLevel().add('power-up', 3, SURFACE - 1, { powerUp: 'elephant-mushroom' });
  }

  /** Pega o cogumelo da coluna 3 andando para a direita e para. */
  function grab(harness: Harness): void {
    run(harness, 0.4, { right: true });
    run(harness, 0.4);
  }

  function solidAt(harness: Harness, cellX: number, cellY: number): boolean {
    return !isAreaClear(harness.simulation.grid, { x: cellX * TILE_SIZE + 4, y: cellY * TILE_SIZE + 4, width: 8, height: 8 });
  }

  function enemyAt(harness: Harness, cellX: number): Enemy {
    const enemy = harness.simulation.enemies.find((candidate) => Math.floor(centerX(candidate.body) / TILE_SIZE) === cellX);

    if (!enemy) {
      throw new Error(`Nenhum inimigo na coluna ${cellX}.`);
    }

    return enemy;
  }

  it('está nos cogumelos do editor, solto e dentro da surpresa', () => {
    const pieces = EDITOR_PIECES.filter((piece) => piece.properties?.powerUp === 'elephant-mushroom');

    expect(pieces.map((piece) => piece.label)).toEqual(
      jasmine.arrayWithExactContents(['Cogumelo Cereja de Elefante', 'Surpresa Cogumelo Cereja de Elefante']),
    );
    expect(pieces.every((piece) => piece.category === 'cogumelos')).toBeTrue();
  });

  it('vira elefante até levar um toque, sem prazo para acabar', () => {
    const harness = start(levelWithElephant().build(META));
    grab(harness);
    run(harness, 20);

    expect(harness.simulation.player.hasPowerUp('elephant-mushroom')).toBeTrue();
  });

  it('a trombada derruba o espinhudo na frente do herói', () => {
    const harness = start(levelWithElephant().add('spiky', 12, SURFACE - 1).build(META));
    const spiky = enemyAt(harness, 12);

    grab(harness);
    harness.simulation.player.placeFeetAt(centerX(spiky.body) - 50, GROUND_Y);
    harness.simulation.step({ ...IDLE_INPUT, actionPressed: true });

    expect(spiky.isDefeated).toBeTrue();
  });

  it('andando contra um tijolo, a tromba quebra o tijolo', () => {
    const harness = start(levelWithElephant().add('brick', 9, SURFACE - 1).build(META));
    grab(harness);

    expect(solidAt(harness, 9, SURFACE - 1)).toBeTrue();

    run(harness, 1.5, { right: true });

    expect(solidAt(harness, 9, SURFACE - 1)).withContext('o tijolo quebrou').toBeFalse();
  });

  it('sem o elefante, andar contra o tijolo não quebra nada', () => {
    const harness = start(flatLevel().add('brick', 9, SURFACE - 1).build(META));

    run(harness, 2, { right: true });

    expect(solidAt(harness, 9, SURFACE - 1)).toBeTrue();
  });
});

describe('Plantas Cantoras do Pedro Maker', () => {
  function sungDegrees(harness: Harness): readonly number[] {
    return harness.events.flatMap((event) => (event.type === 'note' ? [event.degree] : []));
  }

  it('fica com a Planta Carnívora no editor', () => {
    expect(EDITOR_PIECES.find((piece) => piece.type === 'singing-plant')).toEqual(
      jasmine.objectContaining({ category: 'inimigos', label: 'Planta Cantora' }),
    );
  });

  it('canta a canção nota a nota enquanto o herói anda perto, e todas cantam juntas', () => {
    const harness = start(flatLevel().add('singing-plant', 6, SURFACE - 1).add('singing-plant', 7, SURFACE - 1).build(META));

    run(harness, 1.2, { right: true });

    const sung = sungDegrees(harness);

    expect(sung.length).toBeGreaterThan(2);
    expect(sung).toEqual(SINGING_PLANT_MELODY.slice(0, sung.length));
    expect(harness.simulation.singingPlants.plants.every((plant) => plant.sangAt !== null)).toBeTrue();
  });

  it('parado, o herói não faz a planta cantar', () => {
    const harness = start(flatLevel().add('singing-plant', 3, SURFACE - 1).build(META));

    run(harness, 2);

    expect(sungDegrees(harness)).toEqual([]);
  });

  it('longe das plantas, andar não faz ninguém cantar', () => {
    const harness = start(flatLevel(60).add('singing-plant', 50, SURFACE - 1).build(META));

    run(harness, 1, { right: true });

    expect(sungDegrees(harness)).toEqual([]);
  });

  it('não machuca quem encosta nela', () => {
    const harness = start(flatLevel().add('singing-plant', 5, SURFACE - 1).build(META));
    const hearts = lastHud(harness.events)?.hearts;

    walkInto(harness, 5);
    run(harness, 1);

    expect(lastHud(harness.events)?.hearts).toBe(hearts);
  });
});

describe('Flor Estrela Azul do Pedro Maker', () => {
  function levelWithFlower(width = 40): LevelBuilder {
    return flatLevel(width).add('power-up', 3, SURFACE - 1, { powerUp: 'blue-star-flower' });
  }

  it('está nos cogumelos do editor, solta e dentro da surpresa', () => {
    const labels = EDITOR_PIECES.filter((piece) => piece.properties?.powerUp === 'blue-star-flower').map((piece) => piece.label);

    expect(labels).toEqual(jasmine.arrayWithExactContents(['Flor Estrela Azul', 'Surpresa Flor Estrela Azul']));
  });

  const worldBosses = WORLDS.map((world) => world.boss);

  /** O chefão que a flor chamou na partida com essa semente de sorteio. */
  function drawnBossName(bossDrawSeed: number): string | undefined {
    const harness = start(levelWithFlower().build(META), bossDrawSeed);

    run(harness, 0.4, { right: true });

    return harness.simulation.boss?.definition.name;
  }

  it('pegar a flor faz o fim da fase virar um dos chefões dos mundos, no lugar do portal', () => {
    const harness = start(levelWithFlower().build(META));
    const portal = harness.simulation.triggers.portals[0];

    expect(harness.simulation.boss).toBeNull();

    run(harness, 0.4, { right: true });

    const boss = harness.simulation.boss;

    expect(boss).not.toBeNull();
    expect(worldBosses).withContext('é o chefão de um dos seis mundos').toContain(boss!.definition);
    expect(Math.abs(centerX(boss!.body) - portal!.x)).toBeLessThan(TILE_SIZE * 2);
    expect(portal?.isLocked).withContext('o portal some até o chefão cair').toBeTrue();
    expect(portal?.isOpen).toBeFalse();
  });

  it('o mascote fala o nome do chefão sorteado', () => {
    const harness = start(levelWithFlower().build(META));

    run(harness, 0.4, { right: true });

    const name = harness.simulation.boss?.definition.name ?? '';
    const mascot = harness.events.flatMap((event) => (event.type === 'mascot' ? [event.text] : [])).at(-1);

    expect(name).not.toBe('');
    expect(mascot).toContain(`virou o ${name}!`);
  });

  it('sorteia o chefão a cada partida da mesma fase, e a mesma semente repete o sorteio', () => {
    expect(drawnBossName(7)).withContext('a mesma semente chama o mesmo chefão').toBe(drawnBossName(7));

    const names = new Set(Array.from({ length: 12 }, (_, seed) => drawnBossName(seed)));

    expect(names.size).withContext('partidas diferentes da mesma fase chamam chefões diferentes').toBeGreaterThan(1);
    names.forEach((name) => expect(worldBosses.map((boss) => boss.name)).toContain(name ?? ''));
  });

  it('o chefão acorda quando o herói chega perto e aparece no placar com o nome dele', () => {
    const harness = start(levelWithFlower(24).build(META));

    run(harness, 0.4, { right: true });
    run(harness, 3, { right: true });

    const bossEvents = harness.events.flatMap((event) => (event.type === 'boss' && event.boss ? [event.boss] : []));

    expect(harness.simulation.boss?.isAwake).toBeTrue();
    expect(bossEvents.at(-1)?.name).toBe(harness.simulation.boss?.definition.name);
  });

  it('com dois finais, o que ainda falta vira o chefão, e o já passado fica como estava', () => {
    const harness = start(
      new LevelBuilder(60, 15)
        .ground(0, 59, SURFACE)
        .add('start', 2, SURFACE - 1)
        .add('portal', 8, SURFACE - 1)
        .add('portal', 55, SURFACE - 1)
        .add('power-up', 12, SURFACE - 1, { powerUp: 'blue-star-flower' })
        .build(META),
    );
    const [first, second] = harness.simulation.triggers.portals;

    run(harness, 2.5, { right: true });

    const boss = harness.simulation.boss;

    expect(first?.isPassed).withContext('passou pelo primeiro final').toBeTrue();
    expect(boss).not.toBeNull();
    expect(Math.abs(centerX(boss!.body) - second!.x)).toBeLessThan(TILE_SIZE * 2);
    expect(second?.isLocked).toBeTrue();
    expect(first?.isLocked).withContext('o final já passado não volta a fechar').toBeFalse();
  });

  it('sem portal aberto para virar chefão, a flor só brilha', () => {
    const harness = start(levelWithFlower().build(META));

    harness.simulation.triggers.closePortals();
    run(harness, 0.4, { right: true });

    expect(harness.simulation.boss).toBeNull();
  });
});
