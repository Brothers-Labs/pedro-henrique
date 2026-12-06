import { AIR, type CraftCatalog } from '../../content/craft-catalog';
import type { BlockDefinition, PistonPart } from '../../models/content.model';
import type { VoxelWorld } from '../../world/voxel-world';

export interface PistonsContext {
  readonly catalog: CraftCatalog;
  readonly world: VoxelWorld;
  /** Alguém (o herói, uma criatura) está na célula: o braço não sobe para dentro de ninguém. */
  isOccupied(x: number, y: number, z: number): boolean;
  /** Troca o pistão para o outro jeito, sem mexer no braço: o braço que sobrou já saiu do mundo. */
  switchInto(x: number, y: number, z: number, blockId: string): void;
}

/**
 * O pistão: o braço sobe quando o comando liga e desce quando desliga.
 *
 * O braço sempre estica para cima. Assim o pistão não precisa lembrar para
 * onde está virado, e a criança vê na hora o que acontece: o bloco de slime
 * em cima dele sobe e desce com a alavanca.
 *
 * Nada aqui quebra bloco nem tira bloco do mundo: o pistão só empurra para o
 * ar e, travado, simplesmente não estica. Quem decide quando mexer é o
 * circuito; aqui se decide como.
 */
export class Pistons {
  constructor(private readonly context: PistonsContext) {}

  /** O comando mudou: com ele ligado, o braço estica; desligado, recolhe. Devolve se o braço mexeu. */
  move(x: number, y: number, z: number, piston: PistonPart, isPowered: boolean): boolean {
    if (isPowered) {
      return this.extend(x, y, z, piston);
    }

    this.retract(x, y, z, piston);

    return true;
  }

  /**
   * Estica o braço para a célula de cima. Um bloco que estiver ali sobe uma
   * casa, se houver ar para ele. Devolve se esticou: travado (bloco que não se
   * mexe, nada de ar em cima, alguém no caminho, o teto do mundo), o pistão
   * continua recolhido.
   */
  private extend(x: number, y: number, z: number, piston: PistonPart): boolean {
    const { world, catalog } = this.context;
    const headY = y + 1;

    if (!world.contains(x, headY, z) || this.context.isOccupied(x, headY, z)) {
      return false;
    }

    const front = world.get(x, headY, z);

    if (front !== AIR) {
      const pushedY = headY + 1;

      if (!this.isMovable(front) || !this.isEmpty(x, pushedY, z)) {
        return false;
      }

      world.set(x, pushedY, z, front);
    }

    world.set(x, headY, z, catalog.blockNumber(piston.head));

    return true;
  }

  /**
   * Recolhe o braço e puxa de volta o bloco grudento encostado na ponta dele.
   * Recolher nunca trava: sem o braço (quebrado pela criança), o pistão só
   * volta ao jeito recolhido.
   */
  private retract(x: number, y: number, z: number, piston: PistonPart): void {
    const { world, catalog } = this.context;
    const headY = y + 1;
    const pulledY = headY + 1;

    if (world.get(x, headY, z) !== catalog.blockNumber(piston.head)) {
      return;
    }

    world.set(x, headY, z, AIR);

    const pulled = world.get(x, pulledY, z);

    if (piston.pulls.some((id) => catalog.blockNumber(id) === pulled)) {
      world.set(x, pulledY, z, AIR);
      world.set(x, headY, z, pulled);
    }
  }

  /**
   * Um bloco saiu do mundo. Sem o pistão esticado, o braço dele some junto;
   * sem o braço, o pistão de baixo volta ao jeito recolhido — e estica de novo
   * na próxima vez que o comando mudar.
   */
  removed(block: BlockDefinition, x: number, y: number, z: number): void {
    const { world, catalog } = this.context;

    if (block.piston && block.circuit?.powered && world.get(x, y + 1, z) === catalog.blockNumber(block.piston.head)) {
      world.set(x, y + 1, z, AIR);
      return;
    }

    const below = catalog.blockAt(world.get(x, y - 1, z));

    if (below?.piston?.head === block.id && below.circuit?.powered && below.circuit.switchesInto) {
      this.context.switchInto(x, y - 1, z, below.circuit.switchesInto);
    }
  }

  /**
   * Só bloco simples sobe com o braço: o que guarda coisas (baú, fornalha),
   * peça de circuito, TNT, portal, porta, outro pistão, planta e água ficam
   * onde estão. Assim o pistão nunca perde o que a criança guardou nem
   * desmancha um circuito.
   */
  private isMovable(number: number): boolean {
    const block = this.context.catalog.blockAt(number);

    return (
      block !== null &&
      block.shape === 'cube' &&
      block.hardness !== null &&
      block.interaction === null &&
      block.circuit === null &&
      block.piston === null &&
      block.explosive === null &&
      block.portal === null &&
      !block.pairsVertically &&
      !this.isHead(block.id)
    );
  }

  private isEmpty(x: number, y: number, z: number): boolean {
    return this.context.world.contains(x, y, z) && this.context.world.get(x, y, z) === AIR && !this.context.isOccupied(x, y, z);
  }

  private isHead(blockId: string): boolean {
    return this.context.catalog.content.blocks.some((block) => block.piston?.head === blockId);
  }
}
