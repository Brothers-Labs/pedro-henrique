import {
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';

import { context2d, createCanvas, darken, lighten } from '../../art/canvas';
import { BALLOON_COLORS } from '../../art/decor-art';
import type { ThemePalette } from '../../art/palettes';
import { paintSignText } from '../../art/sign-text-art';
import { SLIDE_PHYSICS, TILE_SIZE } from '../../config/physics.config';
import { warpPipeLook, type WarpPipeLook, type WarpPipeOrientation } from '../../config/warp-pipes.config';
import type { LevelObject, LevelTheme } from '../../models/level.model';
import { CHEST_DROP_MS, type Checkpoint, type DoorKind, GOAL_FLAG_HEIGHT, type Portal, type Sign, type TriggerSystem } from '../simulation/triggers';
import { disposeTree } from './dispose';
import { backOut, bounceOut } from './easing';
import { box, buildBoxesGeometry, type VoxelBox } from './voxel-geometry';
import { TERRAIN_DEPTH } from './voxel-mesher';
import type { WorldSpace } from './world-space';

/** Enfeites ficam atrás do plano do Pedro: nunca escondem a ação. */
const DECOR_Z = -0.95;
/** Escada e pés do escorregador ficam logo atrás do Pedro, que sobe e desce na frente deles. */
const SLIDE_FRAME_Z = -0.4;
const DOOR_Z = -0.55;
const SIGN_Z = -0.6;

/** Tábua da placa, em blocos: larga o bastante para uma frase curta ser lida de longe. */
const SIGN_BOARD = { width: 1.5, height: 0.75, centerY: 1.15, depth: 0.1 } as const;
/** Área das letras na frente da tábua, com uma margem de madeira em volta. */
const SIGN_TEXT_WIDTH = SIGN_BOARD.width * 0.9;
const SIGN_TEXT_HEIGHT = SIGN_BOARD.height * 0.8;
/** Resolução da textura das letras: nítida mesmo com a câmera perto. */
const SIGN_TEXTURE_WIDTH = 512;
const SIGN_TEXT_MIN_FONT = 30;

/** O cano não está aqui: a cara dele depende da letra, veja `warpPipe`. */
const DOOR_PARTS: Readonly<Record<Exclude<DoorKind, 'pipe'>, () => readonly VoxelBox[]>> = {
  wooden: woodenDoor,
  golden: goldenDoor,
  secret: secretDoor,
};

/** Altura do cano de pé, do chão ao alto da boca: o eixo em volta do qual ele vira. */
const WARP_PIPE_HEIGHT = 1.73;
/** Quanto do cano de vidro aparece: o bastante para ver a forma e o que está atrás. */
const GLASS_PIPE_OPACITY = 0.45;

const PORTAL_SWIRL_Y = 1.33;
const PORTAL_OPEN_MS = 600;
/** Mastro da bandeira final, em blocos, e o tempo da bandeira descendo até o pé dele. */
const GOAL_POLE_HEIGHT = GOAL_FLAG_HEIGHT / TILE_SIZE;
const GOAL_FLAG_TOP = GOAL_POLE_HEIGHT - 0.55;
const GOAL_FLAG_BOTTOM = 0.75;
const GOAL_FLAG_LOWER_MS = 900;
const CHEST_DROP_HEIGHT = 8.3;
const LID_OPEN_MS = 300;

interface CheckpointModel {
  readonly checkpoint: Checkpoint;
  readonly flag: Mesh;
}

/** Um final da fase na tela: o arco ou o castelo com o redemoinho, ou o mastro com a bandeira. */
interface PortalModel {
  readonly portal: Portal;
  readonly root: Group;
  readonly swirl: Mesh | null;
  /** O pano xadrez da bandeira final, que desce o mastro quando o herói encosta. */
  readonly goalFlag: Mesh | null;
  /** Quando o herói encostou neste final: a bandeira desce e, no final passado, o redemoinho fecha. */
  reachedAt: number | null;
}

/**
 * Os objetos parados da fase — árvores, placas, portas, espinhos — e os que reagem
 * sem física: bandeira do checkpoint, portal e o baú do chefão.
 *
 * Tudo o que não se mexe vira uma malha só; o resto tem peça própria.
 */
export class PropView {
  readonly root = new Group();

  private readonly checkpoints: CheckpointModel[] = [];
  private readonly flagMaterialIdle = new MeshStandardMaterial({ color: '#b8b8c8', roughness: 0.8 });
  private readonly flagMaterialActive = new MeshStandardMaterial({ color: '#4cc94a', emissive: '#2f9e3f', emissiveIntensity: 0.6, roughness: 0.6 });
  private readonly voxelMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private readonly swirlTexture: CanvasTexture;
  /** Uma textura por placa com texto; o `disposeTree` não libera texturas. */
  private readonly signTextures: CanvasTexture[] = [];
  private readonly portals: PortalModel[];
  /** Um modelo por baú, na ordem da lista do jogo: o do chefão entra quando cai. */
  private readonly chests: { readonly root: Group; readonly lid: Group }[] = [];

  constructor(
    objects: readonly LevelObject[],
    private readonly triggers: TriggerSystem,
    private readonly space: WorldSpace,
    private readonly palette: ThemePalette,
    private readonly theme: LevelTheme,
  ) {
    this.root.name = 'objetos';
    this.swirlTexture = paintSwirl();
    this.buildStatic(objects);
    this.buildCheckpoints();
    this.portals = triggers.portals.map((portal) => this.buildPortal(portal));
  }

  update(now: number): void {
    this.updateCheckpoints(now);
    this.portals.forEach((model) => this.updatePortal(model, now));
    this.updateChests(now);
  }

  dispose(): void {
    disposeTree(this.root);
    this.flagMaterialIdle.dispose();
    this.flagMaterialActive.dispose();
    this.swirlTexture.dispose();

    for (const texture of this.signTextures) {
      texture.dispose();
    }
  }

  /** A "árvore" de cada tema: cacto no deserto e no castelo do Rei Cacto, coqueiro na praia, árvore seca no Dia das Bruxas. */
  private treeModel(): readonly VoxelBox[] {
    switch (this.theme) {
      case 'deserto':
      case 'castelo-rei-cacto':
        return cactus(this.palette);
      case 'praia':
        return palm(this.palette);
      case 'dia-das-bruxas':
        return spookyTree(this.palette);
      default:
        return tree(this.palette);
    }
  }

  /** Enfeites, placas e portas: nada disso se mexe, então vira uma malha só. */
  private buildStatic(objects: readonly LevelObject[]): void {
    const parts: VoxelBox[] = [];
    /** O cano transparente vai para uma malha própria, com material de vidro. */
    const glassParts: VoxelBox[] = [];
    const place = (target: VoxelBox[], x: number, y: number, z: number, model: readonly VoxelBox[]): void => {
      for (const part of model) {
        target.push({ ...part, x: part.x + x, y: part.y + y, z: part.z + z });
      }
    };
    const at = (x: number, y: number, z: number, model: readonly VoxelBox[]): void => place(parts, x, y, z, model);

    for (const object of objects) {
      const x = object.x + 0.5;
      const y = this.space.y((object.y + 1) * TILE_SIZE);

      switch (object.type) {
        case 'cannon':
          at(x, y, 0, cannonParts());
          break;
        case 'tree':
          at(x, y, DECOR_Z, this.treeModel());
          break;
        case 'bush':
          at(x, y, DECOR_Z, bush(this.palette));
          break;
        case 'flower':
          at(x, y, DECOR_Z + 0.3, flower(this.palette));
          break;
        case 'rock':
          at(x, y, DECOR_Z, rock(this.palette));
          break;
        case 'fence':
          at(x, y, DECOR_Z, fence());
          break;
        case 'snowman':
          at(x, y, DECOR_Z, snowman());
          break;
        case 'toadstool':
          at(x, y, DECOR_Z + 0.3, toadstool());
          break;
        case 'barrel':
          at(x, y, DECOR_Z, barrel());
          break;
        case 'lamp':
          at(x, y, DECOR_Z, lamp());
          break;
        case 'grass':
          at(x, y, DECOR_Z + 0.3, grass(this.palette));
          break;
        case 'arrow':
          at(x, y, SIGN_Z, arrowSign());
          break;
        case 'crate':
          at(x, y, DECOR_Z, crate());
          break;
        case 'balloons':
          at(x, y, DECOR_Z, balloons());
          break;
        case 'pumpkin':
          at(x, y, DECOR_Z + 0.3, pumpkin());
          break;
        case 'spikes':
          // Bloco do terreno: ocupa a célula inteira, no plano do Pedro.
          at(x, y, 0, spikes());
          break;
        case 'slide':
          at(x, y, 0, slideFrame());
          this.root.add(this.slideRamp(object.x, y));
          break;
        default:
          break;
      }
    }

    for (const sign of this.triggers.signs) {
      const hasText = sign.text.trim().length > 0;

      at(this.space.x(sign.x), this.space.y(sign.y), SIGN_Z, signPost(hasText));

      if (hasText) {
        this.root.add(this.signLettering(sign));
      }
    }

    for (const door of this.triggers.doors) {
      const x = this.space.x(door.x);
      const y = this.space.y(door.y);

      if (door.kind !== 'pipe') {
        at(x, y, DOOR_Z, DOOR_PARTS[door.kind]());
        continue;
      }

      const look = warpPipeLook(door.pair);

      place(look.isGlass ? glassParts : parts, x, y, DOOR_Z, warpPipe(look));
    }

    if (parts.length > 0) {
      const mesh = this.voxelMesh(parts);

      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.root.add(mesh);
    }

    if (glassParts.length > 0) {
      this.root.add(glassMesh(glassParts));
    }
  }

  private buildCheckpoints(): void {
    for (const checkpoint of this.triggers.checkpoints) {
      const group = new Group();
      const flag = new Mesh(buildBoxesGeometry([box(0.32, 0, 0, 0.62, 0.42, 0.04, '#ffffff')]), this.flagMaterialIdle);

      group.position.set(this.space.x(checkpoint.x), this.space.y(checkpoint.y), -0.35);
      group.add(this.voxelMesh(flagPole()));
      flag.position.set(0.05, 1.72, 0);
      flag.castShadow = true;
      group.add(flag);
      this.root.add(group);
      this.checkpoints.push({ checkpoint, flag });
    }
  }

  private updateCheckpoints(now: number): void {
    for (const { checkpoint, flag } of this.checkpoints) {
      flag.material = checkpoint.isActive ? this.flagMaterialActive : this.flagMaterialIdle;
      flag.rotation.y = Math.sin(now / 260 + checkpoint.x) * (checkpoint.isActive ? 0.35 : 0.12);
    }
  }

  private buildPortal(portal: Portal): PortalModel {
    const root = new Group();

    root.position.set(this.space.x(portal.x), this.space.y(portal.y), -0.3);
    this.root.add(root);

    if (portal.look === 'flag') {
      // Sem redemoinho: o mastro fica na frente, onde o herói encosta nele.
      root.position.z = -0.15;
      root.add(this.voxelMesh(goalPole()));

      const goalFlag = this.voxelMesh(checkeredFlag());

      goalFlag.position.y = GOAL_FLAG_TOP;
      root.add(goalFlag);

      return { portal, root, swirl: null, goalFlag, reachedAt: null };
    }

    root.add(this.voxelMesh(portal.look === 'castle' ? castleFrame() : portalFrame()));

    const swirl = new Mesh(
      new CircleGeometry(0.82, 36),
      new MeshBasicMaterial({ map: this.swirlTexture, transparent: true, side: DoubleSide, depthWrite: false }),
    );

    swirl.position.y = PORTAL_SWIRL_Y;
    root.add(swirl);

    return { portal, root, swirl, goalFlag: null, reachedAt: null };
  }

  private updatePortal(model: PortalModel, now: number): void {
    const { portal, root, swirl, goalFlag } = model;

    root.visible = !portal.isLocked;

    if (!portal.isOpen && !portal.isLocked && model.reachedAt === null) {
      model.reachedAt = now;
    }

    const reached = model.reachedAt === null ? 0 : Math.min(1, (now - model.reachedAt) / GOAL_FLAG_LOWER_MS);

    if (swirl) {
      swirl.rotation.z = -now / 250;
      // O final já passado fecha o redemoinho: dá para ver de longe que só falta o outro.
      swirl.scale.setScalar(portal.isPassed ? 1 - reached : 1);
    }

    if (goalFlag) {
      // Herói no mastro: a bandeira desce até lá embaixo; antes, só balança ao vento.
      goalFlag.position.y = GOAL_FLAG_TOP - (GOAL_FLAG_TOP - GOAL_FLAG_BOTTOM) * reached;
      goalFlag.rotation.y = Math.sin(now / 300) * 0.18;
    }

    const opening = portal.openedAt === null ? 1 : Math.min(1, (now - portal.openedAt) / PORTAL_OPEN_MS);
    root.scale.setScalar(backOut(opening));
  }

  private updateChests(now: number): void {
    this.triggers.chests.forEach((chest, index) => {
      const view = this.chests[index] ?? this.buildChest();

      this.chests[index] = view;

      const drop = Math.min(1, (now - chest.droppedAt) / CHEST_DROP_MS);
      const opened = chest.openedAt === null ? 0 : Math.min(1, (now - chest.openedAt) / LID_OPEN_MS);

      view.root.position.set(this.space.x(chest.x), this.space.y(chest.groundY) + (1 - bounceOut(drop)) * CHEST_DROP_HEIGHT, 0);
      view.lid.rotation.x = -opened * 1.9;
    });
  }

  private buildChest(): { readonly root: Group; readonly lid: Group } {
    const root = new Group();
    const lid = new Group();
    const wood = '#a8662f';
    const gold = '#ffc629';

    root.add(
      this.voxelMesh([
        box(0, 0.26, 0, 0.9, 0.52, 0.6, wood),
        box(0, 0.26, 0.305, 0.94, 0.08, 0.02, gold),
        box(0, 0.4, 0.31, 0.14, 0.18, 0.03, gold),
      ]),
    );
    lid.position.set(0, 0.52, -0.3);
    lid.add(this.voxelMesh([box(0, 0.12, 0.3, 0.92, 0.24, 0.62, darken(wood, 0.1)), box(0, 0.12, 0.615, 0.94, 0.06, 0.02, gold)]));
    root.add(lid);
    this.root.add(root);

    return { root, lid };
  }

  /**
   * A rampa inclinada, numa peça própria: as caixas são sempre retas, então
   * a rampa é montada deitada e girada. O piso fica rente à rampa da física.
   */
  private slideRamp(cellX: number, groundY: number): Mesh {
    const { length, height } = SLIDE_PHYSICS;
    const span = Math.hypot(length, height);
    const geometry = buildBoxesGeometry([
      box(0, -0.05, 0, span, 0.1, 0.9, '#ff5a5a'),
      box(0, 0.12, -0.44, span, 0.34, 0.06, '#ffd23f'),
      box(0, 0.06, 0.44, span, 0.16, 0.06, '#ffd23f'),
    ]).rotateZ(-Math.atan2(height, length));
    const mesh = new Mesh(geometry, this.voxelMaterial);

    mesh.position.set(cellX + 1 + length / 2, groundY + height / 2, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  /** As letras da placa, pintadas numa textura e coladas na frente da tábua. */
  private signLettering(sign: Sign): Mesh {
    const height = Math.round((SIGN_TEXTURE_WIDTH * SIGN_TEXT_HEIGHT) / SIGN_TEXT_WIDTH);
    const canvas = createCanvas(SIGN_TEXTURE_WIDTH, height);

    paintSignText(context2d(canvas), sign.text, { x: 0, y: 0, width: SIGN_TEXTURE_WIDTH, height }, SIGN_TEXT_MIN_FONT);

    const texture = new CanvasTexture(canvas);

    texture.colorSpace = SRGBColorSpace;
    this.signTextures.push(texture);

    const lettering = new Mesh(
      new PlaneGeometry(SIGN_TEXT_WIDTH, SIGN_TEXT_HEIGHT),
      new MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.9 }),
    );

    lettering.name = 'texto-da-placa';
    lettering.position.set(
      this.space.x(sign.x),
      this.space.y(sign.y) + SIGN_BOARD.centerY,
      SIGN_Z + SIGN_BOARD.depth / 2 + 0.006,
    );

    return lettering;
  }

  private voxelMesh(parts: readonly VoxelBox[]): Mesh {
    const mesh = new Mesh(buildBoxesGeometry(parts), this.voxelMaterial);

    mesh.castShadow = true;

    return mesh;
  }
}

function tree(palette: ThemePalette): readonly VoxelBox[] {
  return [
    box(0, 0.8, 0, 0.34, 1.6, 0.34, palette.trunk),
    box(0, 2.0, 0, 1.7, 1.1, 1.4, palette.foliage),
    box(0, 2.8, 0, 1.1, 0.6, 1.0, lighten(palette.foliage, 0.1)),
    box(0.55, 1.6, 0.45, 0.5, 0.4, 0.5, darken(palette.foliage, 0.12)),
  ];
}

/** Coqueiro da praia: tronco inclinado em degraus e folhas abertas em cruz. */
function palm(palette: ThemePalette): readonly VoxelBox[] {
  const leaf = palette.foliage;

  return [
    box(0, 0.6, 0, 0.3, 1.2, 0.3, palette.trunk),
    box(0.12, 1.6, 0, 0.28, 0.9, 0.28, darken(palette.trunk, 0.1)),
    box(0.24, 2.4, 0, 0.26, 0.8, 0.26, palette.trunk),
    box(0.24, 2.9, 0, 2.2, 0.16, 0.5, leaf),
    box(0.24, 2.9, 0, 0.5, 0.16, 1.6, darken(leaf, 0.1)),
    box(0.24, 3.05, 0, 0.8, 0.2, 0.8, lighten(leaf, 0.12)),
    box(0.4, 2.7, 0.2, 0.22, 0.22, 0.22, '#7a4b2a'),
  ];
}

function cactus(palette: ThemePalette): readonly VoxelBox[] {
  const green = palette.foliage;

  return [
    box(0, 1.0, 0, 0.44, 2.0, 0.44, green),
    box(-0.42, 1.0, 0, 0.4, 0.24, 0.3, green),
    box(-0.54, 1.35, 0, 0.2, 0.5, 0.3, green),
    box(0.4, 1.3, 0, 0.36, 0.22, 0.3, green),
    box(0.5, 1.6, 0, 0.2, 0.4, 0.3, green),
    box(0, 2.06, 0, 0.16, 0.12, 0.16, palette.flower),
  ];
}

function bush(palette: ThemePalette): readonly VoxelBox[] {
  return [
    box(-0.25, 0.3, 0, 0.6, 0.6, 0.6, palette.foliage),
    box(0.25, 0.25, 0.05, 0.55, 0.5, 0.55, darken(palette.foliage, 0.1)),
    box(0, 0.55, 0, 0.5, 0.35, 0.5, lighten(palette.foliage, 0.1)),
  ];
}

function flower(palette: ThemePalette): readonly VoxelBox[] {
  return [
    box(0, 0.2, 0, 0.05, 0.4, 0.05, palette.foliageDark),
    box(0.08, 0.16, 0, 0.12, 0.05, 0.05, palette.foliageDark),
    box(0, 0.45, 0, 0.24, 0.14, 0.24, palette.flower),
    box(0, 0.46, 0, 0.1, 0.16, 0.1, '#ffe066'),
  ];
}

function rock(palette: ThemePalette): readonly VoxelBox[] {
  return [
    box(0, 0.2, 0, 0.7, 0.4, 0.6, palette.stone),
    box(0.15, 0.45, 0, 0.36, 0.2, 0.4, lighten(palette.stone, 0.12)),
  ];
}

function fence(): readonly VoxelBox[] {
  const wood = '#d9a066';
  const rail = darken(wood, 0.12);

  return [
    box(-0.32, 0.36, 0, 0.16, 0.72, 0.12, wood),
    box(0.32, 0.36, 0, 0.16, 0.72, 0.12, wood),
    box(-0.32, 0.76, 0, 0.1, 0.08, 0.1, lighten(wood, 0.1)),
    box(0.32, 0.76, 0, 0.1, 0.08, 0.1, lighten(wood, 0.1)),
    box(0, 0.5, 0.08, 1.0, 0.1, 0.06, rail),
    box(0, 0.26, 0.08, 1.0, 0.1, 0.06, rail),
  ];
}

function snowman(): readonly VoxelBox[] {
  const snow = '#f7fbff';

  return [
    box(0, 0.32, 0, 0.66, 0.64, 0.6, snow),
    box(0, 0.88, 0, 0.46, 0.46, 0.42, snow),
    box(0, 0.68, 0, 0.5, 0.08, 0.46, '#e8505b'),
    box(0.12, 0.62, 0.24, 0.12, 0.2, 0.04, '#e8505b'),
    box(-0.1, 0.96, 0.215, 0.06, 0.06, 0.02, '#2a2350'),
    box(0.1, 0.96, 0.215, 0.06, 0.06, 0.02, '#2a2350'),
    box(0, 0.86, 0.3, 0.08, 0.08, 0.18, '#ff8a3d'),
    box(0, 0.42, 0.305, 0.07, 0.07, 0.02, '#2a2350'),
    box(0, 0.22, 0.305, 0.07, 0.07, 0.02, '#2a2350'),
    box(0, 1.13, 0, 0.5, 0.05, 0.46, '#2a2350'),
    box(0, 1.28, 0, 0.3, 0.26, 0.28, '#2a2350'),
  ];
}

/** Árvore seca do Dia das Bruxas: tronco torto, galhos sem folha e duas folhinhas laranja que sobraram. */
function spookyTree(palette: ThemePalette): readonly VoxelBox[] {
  const bark = palette.trunk;

  return [
    box(0, 0.9, 0, 0.4, 1.8, 0.4, bark),
    box(0.1, 2.0, 0, 0.3, 0.6, 0.3, darken(bark, 0.1)),
    box(-0.45, 1.7, 0, 0.6, 0.16, 0.16, bark),
    box(-0.78, 1.95, 0, 0.16, 0.5, 0.16, bark),
    box(0.5, 2.2, 0, 0.6, 0.14, 0.14, bark),
    box(0.82, 2.45, 0, 0.14, 0.4, 0.14, bark),
    box(0.15, 2.45, 0, 0.14, 0.4, 0.14, bark),
    box(-0.78, 2.25, 0, 0.18, 0.12, 0.12, palette.foliage),
    box(0.82, 2.7, 0, 0.16, 0.12, 0.12, palette.foliage),
  ];
}

/** Abóbora de enfeite: gomos laranja, cabinho verde e a cara de lanterna acesa na frente. */
function pumpkin(): readonly VoxelBox[] {
  return [
    box(0, 0.24, 0, 0.62, 0.42, 0.52, '#ff8a1f'),
    box(0, 0.24, 0, 0.46, 0.48, 0.58, '#ff9a33'),
    box(0, 0.52, 0, 0.08, 0.14, 0.08, '#5a8a2e'),
    box(-0.11, 0.3, 0.295, 0.1, 0.08, 0.01, '#ffe066'),
    box(0.11, 0.3, 0.295, 0.1, 0.08, 0.01, '#ffe066'),
    box(0, 0.16, 0.295, 0.28, 0.06, 0.01, '#ffe066'),
  ];
}

function toadstool(): readonly VoxelBox[] {
  return [
    box(0, 0.16, 0, 0.16, 0.32, 0.16, '#fff3d6'),
    box(0, 0.38, 0, 0.5, 0.16, 0.5, '#e8505b'),
    box(0, 0.5, 0, 0.3, 0.1, 0.3, '#f06a73'),
    box(-0.12, 0.47, 0.18, 0.1, 0.04, 0.1, '#ffffff'),
    box(0.14, 0.44, -0.1, 0.08, 0.04, 0.08, '#ffffff'),
  ];
}

function barrel(): readonly VoxelBox[] {
  const wood = '#a8662f';
  const band = '#5a3d2a';

  return [
    box(0, 0.4, 0, 0.56, 0.8, 0.56, wood),
    box(0, 0.4, 0, 0.64, 0.5, 0.64, lighten(wood, 0.06)),
    box(0, 0.18, 0, 0.66, 0.06, 0.66, band),
    box(0, 0.62, 0, 0.66, 0.06, 0.66, band),
    box(0, 0.81, 0, 0.46, 0.02, 0.46, darken(wood, 0.2)),
  ];
}

/** Poste de rua com a lanterna acesa no alto. */
function lamp(): readonly VoxelBox[] {
  const iron = '#3d4254';

  return [
    box(0, 0.08, 0, 0.36, 0.16, 0.36, iron),
    box(0, 1.1, 0, 0.1, 2.0, 0.1, iron),
    box(0, 2.18, 0, 0.36, 0.06, 0.36, iron),
    box(0, 2.34, 0, 0.28, 0.26, 0.28, '#ffe066'),
    box(0, 2.5, 0, 0.36, 0.06, 0.36, iron),
    box(0, 2.58, 0, 0.12, 0.1, 0.12, iron),
  ];
}

/** Tufinhos de grama de alturas diferentes, na cor das folhas do tema. */
function grass(palette: ThemePalette): readonly VoxelBox[] {
  return [
    box(-0.22, 0.12, 0, 0.08, 0.24, 0.08, palette.foliage),
    box(-0.1, 0.18, 0.06, 0.08, 0.36, 0.08, lighten(palette.foliage, 0.1)),
    box(0.04, 0.14, -0.04, 0.08, 0.28, 0.08, palette.foliageDark),
    box(0.16, 0.2, 0.04, 0.08, 0.4, 0.08, palette.foliage),
    box(0.27, 0.1, 0, 0.08, 0.2, 0.08, lighten(palette.foliage, 0.1)),
  ];
}

/** Placa com a seta apontando para a direita, o caminho do portal. */
function arrowSign(): readonly VoxelBox[] {
  const board = '#d9a066';
  const arrow = '#e8505b';

  return [
    box(0, 0.45, 0, 0.12, 0.9, 0.12, '#8a5a33'),
    box(0, 0.95, 0, 0.9, 0.5, 0.1, board),
    box(-0.1, 0.95, 0.055, 0.4, 0.12, 0.01, arrow),
    box(0.16, 0.95, 0.055, 0.12, 0.3, 0.01, arrow),
    box(0.24, 0.95, 0.055, 0.08, 0.18, 0.01, arrow),
    box(0.3, 0.95, 0.055, 0.04, 0.08, 0.01, arrow),
  ];
}

function crate(): readonly VoxelBox[] {
  const wood = '#c98a4b';
  const edge = darken(wood, 0.25);

  return [
    box(0, 0.36, 0, 0.72, 0.72, 0.72, wood),
    box(0, 0.36, 0.365, 0.72, 0.08, 0.02, edge),
    box(0, 0.04, 0.365, 0.72, 0.08, 0.02, edge),
    box(0, 0.68, 0.365, 0.72, 0.08, 0.02, edge),
    box(-0.32, 0.36, 0.365, 0.08, 0.72, 0.02, edge),
    box(0.32, 0.36, 0.365, 0.08, 0.72, 0.02, edge),
  ];
}

/**
 * Cacho de balões: um pesinho no chão, três barbantes e os balões vermelho,
 * amarelo e azul lá em cima, cada um com o nozinho embaixo e um brilho.
 */
function balloons(): readonly VoxelBox[] {
  const string = '#f4f1e8';
  const parts: VoxelBox[] = [box(0, 0.06, 0, 0.22, 0.12, 0.22, '#8d8aa6')];
  const bunch = [
    { x: -0.24, top: 1.45, color: BALLOON_COLORS[0] },
    { x: 0, top: 1.7, color: BALLOON_COLORS[1] },
    { x: 0.24, top: 1.45, color: BALLOON_COLORS[2] },
  ];

  for (const balloon of bunch) {
    const stringHeight = balloon.top - 0.12;

    parts.push(
      box(balloon.x / 2, 0.12 + stringHeight / 2, 0, 0.03, stringHeight, 0.03, string),
      box(balloon.x, balloon.top + 0.02, 0, 0.08, 0.06, 0.08, darken(balloon.color, 0.2)),
      box(balloon.x, balloon.top + 0.25, 0, 0.36, 0.42, 0.36, balloon.color),
      box(balloon.x, balloon.top + 0.25, 0, 0.26, 0.5, 0.26, balloon.color),
      box(balloon.x - 0.08, balloon.top + 0.36, 0.17, 0.07, 0.1, 0.03, lighten(balloon.color, 0.45)),
    );
  }

  return parts;
}

/**
 * Escada, patamar e o pé do meio do escorregador, a partir do pé da escada.
 * A rampa inclinada é desenhada à parte (`PropView.slideRamp`).
 */
function slideFrame(): readonly VoxelBox[] {
  const { length, height } = SLIDE_PHYSICS;
  const metal = '#3fa3f5';
  const rung = '#c9cfdd';
  const parts: VoxelBox[] = [
    box(-0.36, height / 2, SLIDE_FRAME_Z, 0.1, height, 0.1, metal),
    box(0.36, height / 2, SLIDE_FRAME_Z, 0.1, height, 0.1, metal),
    box(0, height - 0.06, 0, 1, 0.12, 0.9, '#ff5a5a'),
    box(0, height + 0.25, -0.44, 1, 0.5, 0.06, '#ffd23f'),
  ];

  for (let step = 0.5; step < height; step += 0.5) {
    parts.push(box(0, step, SLIDE_FRAME_Z, 0.72, 0.07, 0.07, rung));
  }

  // O pé do meio segura a rampa onde ela ainda está alta.
  const middleX = 0.5 + length / 3;
  const middleHeight = height * (1 - (middleX - 0.5) / length);

  parts.push(box(middleX, middleHeight / 2, SLIDE_FRAME_Z, 0.1, middleHeight, 0.1, metal));

  return parts;
}

/** Espinhos prateados em três fileiras, cobrindo a faixa toda do terreno. */
function spikes(): readonly VoxelBox[] {
  const steel = '#c9cfdd';
  const rowSpacing = TERRAIN_DEPTH / 3;
  const parts: VoxelBox[] = [box(0, 0.15, 0, 1, 0.3, TERRAIN_DEPTH, '#4b4470')];

  for (let row = -1; row <= 1; row += 1) {
    for (const x of [-0.32, 0, 0.32]) {
      const z = row * rowSpacing;

      parts.push(
        box(x, 0.42, z, 0.26, 0.24, 0.26, steel),
        box(x, 0.62, z, 0.16, 0.18, 0.16, lighten(steel, 0.1)),
        box(x, 0.78, z, 0.07, 0.16, 0.07, '#ffffff'),
      );
    }
  }

  return parts;
}

/** Poste com a tábua; sem texto, duas riscas fazem as vezes das letras. */
function signPost(hasText: boolean): readonly VoxelBox[] {
  const { width, height, centerY, depth } = SIGN_BOARD;
  const post = box(0, 0.45, 0, 0.12, 0.9, 0.12, '#8a5a33');
  const board = box(0, centerY, 0, width, height, depth, '#d9a066');
  const frame = box(0, centerY, -0.01, width + 0.08, height + 0.08, depth, '#8a5a33');

  if (hasText) {
    return [post, frame, board];
  }

  return [
    post,
    frame,
    board,
    box(0, centerY + 0.1, depth / 2 + 0.005, width * 0.66, 0.06, 0.01, '#8a5a33'),
    box(0, centerY - 0.1, depth / 2 + 0.005, width * 0.55, 0.06, 0.01, '#8a5a33'),
  ];
}

/** Cano mágico: tubo com a boca mais larga e a entrada escura na frente, virado como a letra manda. */
function warpPipe(look: WarpPipeLook): readonly VoxelBox[] {
  const { body, shine, rim, hole } = look.palette;
  const standing = [
    box(0, 0.7, 0, 0.78, 1.4, 0.6, body),
    box(-0.24, 0.7, 0.305, 0.08, 1.4, 0.01, shine),
    box(0, 1.55, 0, 1.0, 0.36, 0.72, body),
    box(-0.32, 1.55, 0.365, 0.1, 0.36, 0.01, shine),
    box(0, 1.55, 0.37, 1.0, 0.04, 0.01, rim),
    box(0, 0.62, 0.305, 0.5, 1.0, 0.02, hole),
  ];

  return standing.map((part) => turnPipePart(part, look.orientation));
}

/**
 * Leva uma peça do cano de pé para a posição do cano virado. De cabeça pra
 * baixo, espelha na altura; deitado, gira um quarto de volta e fica com a
 * barriga no chão da célula, centrado nela.
 */
function turnPipePart(part: VoxelBox, orientation: WarpPipeOrientation): VoxelBox {
  const lying = { y: 0.5 + part.x, width: part.height, height: part.width };

  switch (orientation) {
    case 'up':
      return part;
    case 'down':
      return { ...part, y: WARP_PIPE_HEIGHT - part.y };
    case 'right':
      return { ...part, ...lying, x: part.y - WARP_PIPE_HEIGHT / 2 };
    case 'left':
      return { ...part, ...lying, x: WARP_PIPE_HEIGHT / 2 - part.y };
  }
}

/** Os canos de vidro numa malha só, meio transparente e sem esconder o que fica atrás. */
function glassMesh(parts: readonly VoxelBox[]): Mesh {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.1,
    transparent: true,
    opacity: GLASS_PIPE_OPACITY,
    depthWrite: false,
  });
  const mesh = new Mesh(buildBoxesGeometry(parts), material);

  mesh.matrixAutoUpdate = false;

  return mesh;
}

function woodenDoor(): readonly VoxelBox[] {
  return [
    box(0, 1.0, 0, 1.0, 2.0, 0.24, '#6d4127'),
    box(0, 0.92, 0.07, 0.78, 1.8, 0.14, '#b9824e'),
    box(0, 1.35, 0.15, 0.6, 0.05, 0.02, '#8f5c38'),
    box(0, 0.6, 0.15, 0.6, 0.05, 0.02, '#8f5c38'),
    box(0.26, 0.95, 0.16, 0.08, 0.08, 0.04, '#ffc629'),
  ];
}

function goldenDoor(): readonly VoxelBox[] {
  return [
    box(0, 1.0, 0, 1.0, 2.0, 0.24, '#b8860b'),
    box(0, 0.92, 0.07, 0.78, 1.8, 0.14, '#ffcf3f'),
    box(-0.13, 0.92, 0.145, 0.03, 1.8, 0.01, '#e0a800'),
    box(0.13, 0.92, 0.145, 0.03, 1.8, 0.01, '#e0a800'),
    box(0, 1.55, 0.16, 0.2, 0.2, 0.04, '#6fe3ff'),
    box(0.26, 0.95, 0.16, 0.08, 0.08, 0.04, '#ffffff'),
  ];
}

function secretDoor(): readonly VoxelBox[] {
  return [
    box(0, 1.0, 0, 1.0, 2.0, 0.24, '#5d5487'),
    box(0, 0.92, 0.07, 0.78, 1.8, 0.14, '#8e84c2'),
    box(0, 1.25, 0.15, 0.3, 0.3, 0.02, '#ffe066'),
    box(0, 1.25, 0.16, 0.12, 0.44, 0.01, '#ffe066'),
    box(0, 1.25, 0.16, 0.44, 0.12, 0.01, '#ffe066'),
  ];
}

function flagPole(): readonly VoxelBox[] {
  return [
    box(0, 0.1, 0, 0.5, 0.2, 0.5, '#9aa3b5'),
    box(0, 1.05, 0, 0.08, 1.9, 0.08, '#e6e8f0'),
    box(0, 2.04, 0, 0.16, 0.16, 0.16, '#ffc629'),
  ];
}

/** Arco de pedra do portal, alto o bastante para o Pedro passar por dentro. */
function portalFrame(): readonly VoxelBox[] {
  const stone = '#8f7bd6';
  const light = '#b9a8f5';

  return [
    box(-1.05, 1.15, 0, 0.42, 2.3, 0.6, stone),
    box(1.05, 1.15, 0, 0.42, 2.3, 0.6, stone),
    box(0, 2.45, 0, 2.52, 0.42, 0.6, stone),
    box(0, 2.72, 0, 1.4, 0.16, 0.5, light),
    box(-1.05, 0.08, 0, 0.6, 0.16, 0.7, darken(stone, 0.2)),
    box(1.05, 0.08, 0, 0.6, 0.16, 0.7, darken(stone, 0.2)),
    box(0, 2.45, 0.31, 0.3, 0.2, 0.02, '#ffe066'),
  ];
}

/**
 * Castelo do fim da fase: duas torres com ameias e telhado vermelho, a muralha
 * por cima do portão e a bandeira no alto. O portão tem a largura do arco do
 * portal, para o redemoinho caber nele do mesmo jeito.
 */
function castleFrame(): readonly VoxelBox[] {
  const wall = '#9aa3b5';
  const tower = darken(wall, 0.12);
  const roof = '#e8343a';
  const towers = [-1, 1].flatMap((side) => [
    box(side * 1.3, 1.5, 0, 0.72, 3, 0.8, tower),
    box(side * 1.3, 3.12, 0, 0.84, 0.24, 0.9, darken(tower, 0.15)),
    box(side * 1.3, 3.42, 0, 0.6, 0.36, 0.66, roof),
    box(side * 1.3, 3.74, 0, 0.32, 0.28, 0.36, roof),
    box(side * 1.3, 2.2, 0.41, 0.18, 0.3, 0.02, '#2a2350'),
    box(side * 1.3, 0.08, 0, 0.9, 0.16, 0.95, darken(wall, 0.25)),
  ]);
  const battlements = [-0.6, 0, 0.6].map((x) => box(x, 3.06, 0, 0.3, 0.22, 0.6, wall));

  return [
    ...towers,
    box(0, 2.62, 0, 1.9, 0.76, 0.6, wall),
    ...battlements,
    box(0, 2.3, 0.31, 1.6, 0.06, 0.02, lighten(wall, 0.25)),
    box(0, 3.72, 0, 0.06, 1.1, 0.06, '#e6e8f0'),
    box(0.24, 4.05, 0, 0.42, 0.3, 0.04, '#ffd23f'),
  ];
}

/**
 * Mastro da bandeira final: base de pedra de um bloco, mastro branco com a
 * altura de cinco blocos e a bola dourada no alto. Os pés ficam em y = 0.
 */
function goalPole(): readonly VoxelBox[] {
  return [
    box(0, 0.2, 0, 0.9, 0.4, 0.9, '#6b6f80'),
    box(0, 0.44, 0, 0.7, 0.08, 0.7, '#8a8fa8'),
    box(0, GOAL_POLE_HEIGHT / 2 + 0.24, 0, 0.12, GOAL_POLE_HEIGHT - 0.48, 0.12, '#e6e8f0'),
    box(0, GOAL_POLE_HEIGHT, 0, 0.3, 0.3, 0.3, '#ffd23f'),
    box(-0.06, GOAL_POLE_HEIGHT + 0.06, 0.15, 0.08, 0.08, 0.01, '#fff6c2'),
  ];
}

/** O pano xadrez preto e branco, preso à esquerda do mastro. O centro dele fica em y = 0. */
function checkeredFlag(): readonly VoxelBox[] {
  const columns = 5;
  const rows = 4;
  const cell = 0.18;
  const squares: VoxelBox[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = -0.08 - cell / 2 - column * cell;
      const y = (rows / 2 - row - 0.5) * cell;

      squares.push(box(x, y, 0, cell, cell, 0.04, (row + column) % 2 === 0 ? '#1a1a2e' : '#ffffff'));
    }
  }

  return squares;
}

/** Redemoinho do portal: espiral colorida num disco, girando no jogo. */
function paintSwirl(): CanvasTexture {
  const size = 128;
  const canvas = createCanvas(size, size);
  const context = context2d(canvas);
  const center = size / 2;
  const gradient = context.createRadialGradient(center, center, 4, center, center, center);

  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.35, '#b39cff');
  gradient.addColorStop(0.8, '#4fd8ff');
  gradient.addColorStop(1, 'rgba(79, 216, 255, 0)');
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(center, center, center, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  context.lineWidth = 5;

  for (let arm = 0; arm < 3; arm += 1) {
    context.beginPath();

    for (let step = 0; step <= 40; step += 1) {
      const angle = (arm * Math.PI * 2) / 3 + step * 0.16;
      const radius = step * 1.4;
      const x = center + Math.cos(angle) * radius;
      const y = center + Math.sin(angle) * radius;

      if (step === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }

    context.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;

  return texture;
}


/** Corpo de ferro com boca escura dos dois lados e base sólida. */
function cannonParts(): readonly VoxelBox[] {
  return [
    box(0, 0.14, 0, 0.96, 0.28, 0.9, '#414956'),
    box(0, 0.62, 0, 0.94, 0.72, 0.68, '#626d7c'),
    box(0, 0.64, 0.35, 0.7, 0.46, 0.04, '#2c3440'),
    box(-0.48, 0.64, 0, 0.04, 0.48, 0.48, '#141b24'),
    box(0.48, 0.64, 0, 0.04, 0.48, 0.48, '#141b24'),
    box(0, 0.93, 0, 0.98, 0.1, 0.74, '#8b99ab'),
  ];
}
