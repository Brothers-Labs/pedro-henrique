import { Group, Mesh, MeshStandardMaterial } from 'three';

import type { SingingPlant } from '../simulation/singing-plants';
import { disposeTree } from './dispose';
import { box, buildBoxesGeometry, type VoxelBox } from './voxel-geometry';
import type { WorldSpace } from './world-space';

/** Quanto tempo a boca fica aberta depois de cada nota. */
const SING_MS = 260;
/** Balanço de quem espera a próxima nota, e o pulinho da cabeça ao cantar. */
const IDLE_SWAY = 0.06;
const IDLE_PERIOD_MS = 700;
const SING_STRETCH = 0.18;
const HEAD_Y = 0.95;

/** Caule e folhas, presos no chão: os pés ficam em y = 0. */
function stemParts(): readonly VoxelBox[] {
  return [
    box(0, 0.4, 0, 0.1, 0.8, 0.1, '#2f9e44'),
    box(-0.16, 0.3, 0, 0.24, 0.07, 0.12, '#51cf66'),
    box(0.16, 0.45, 0, 0.24, 0.07, 0.12, '#51cf66'),
  ];
}

/** A cabeça de bolinhas, sem os lábios: o centro dela fica em y = 0, para pular no lugar. */
function headParts(): readonly VoxelBox[] {
  const head = '#e64980';
  const dots = '#fff0f6';

  return [
    box(0, 0, 0, 0.5, 0.42, 0.42, head),
    box(-0.14, 0.12, 0.215, 0.07, 0.07, 0.01, dots),
    box(0.15, 0.08, 0.215, 0.07, 0.07, 0.01, dots),
    box(-0.07, 0.15, 0.215, 0.05, 0.08, 0.01, '#2a2350'),
    box(0.07, 0.15, 0.215, 0.05, 0.08, 0.01, '#2a2350'),
  ];
}

/** A boca: fechada é uma risquinha; cantando, ela estica para baixo. */
function mouthParts(): readonly VoxelBox[] {
  return [box(0, 0, 0.215, 0.2, 0.08, 0.01, '#5c0f2e')];
}

interface PlantModel {
  readonly plant: SingingPlant;
  readonly head: Group;
  readonly mouth: Mesh;
}

/**
 * As Plantas Cantoras em 3D: balançam esperando e, a cada nota, a cabeça dá um
 * pulinho e a boca abre. Cada uma tem grupo próprio para se mexer sozinha.
 */
export class SingingPlantView {
  readonly root = new Group();

  private readonly models: PlantModel[] = [];

  constructor(plants: readonly SingingPlant[], space: WorldSpace) {
    this.root.name = 'plantas-cantoras';

    if (plants.length === 0) {
      return;
    }

    const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
    const stem = buildBoxesGeometry(stemParts());
    const headGeometry = buildBoxesGeometry(headParts());
    const mouthGeometry = buildBoxesGeometry(mouthParts());

    for (const plant of plants) {
      const group = new Group();
      const head = new Group();
      const mouth = new Mesh(mouthGeometry, material);
      const headMesh = new Mesh(headGeometry, material);
      const stemMesh = new Mesh(stem, material);

      headMesh.castShadow = true;
      stemMesh.castShadow = true;
      mouth.position.y = -0.08;
      head.position.y = HEAD_Y;
      head.add(headMesh, mouth);
      group.add(stemMesh, head);
      // Na frente dos enfeites e atrás do herói, como a Flor Falante.
      group.position.set(space.x(plant.x), space.y(plant.y), -0.3);
      this.root.add(group);
      this.models.push({ plant, head, mouth });
    }
  }

  update(now: number): void {
    for (const { plant, head, mouth } of this.models) {
      const singing = plant.sangAt === null ? 0 : Math.max(0, 1 - (now - plant.sangAt) / SING_MS);

      head.rotation.z = Math.sin(now / IDLE_PERIOD_MS) * IDLE_SWAY;
      head.position.y = HEAD_Y + singing * SING_STRETCH * 0.5;
      head.scale.set(1, 1 + singing * SING_STRETCH, 1);
      mouth.scale.set(1, 1 + singing * 2.5, 1);
    }
  }

  dispose(): void {
    disposeTree(this.root);
  }
}
