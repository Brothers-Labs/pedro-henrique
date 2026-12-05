import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { HarborKitchen } from '../../components/harbor-kitchen/harbor-kitchen';
import { HARBOR_GENERATORS, itemChain, itemStage, maxLevelOf } from '../../data/harbor-items.data';
import type { BoardItem, HarborGenerator, IngredientChainId, Reward } from '../../models/harbor.model';
import { collectReward, GENERATOR_ENERGY_COST, isGeneratorUnlocked } from '../../rules/board-actions';
import { canMerge } from '../../rules/board';
import { describeReward } from '../../rules/format';
import { HarborStore } from '../../services/harbor-store.service';

interface GeneratorView {
  readonly generator: HarborGenerator;
  readonly isUnlocked: boolean;
}

interface CellView {
  readonly index: number;
  readonly emoji: string;
  readonly label: string;
  readonly isSelected: boolean;
  /** Igual ao item escolhido: dá para juntar com ele. */
  readonly isMatch: boolean;
}

interface SelectionView {
  readonly index: number;
  readonly emoji: string;
  readonly name: string;
  readonly levelText: string;
  readonly nextText: string;
  readonly reward: Reward | null;
}

/**
 * O porto: geradores no alto, tabuleiro no meio e a cozinha ao lado.
 *
 * Dá para jogar de dois jeitos, os dois com o mesmo resultado: arrastar um
 * item até o outro, ou tocar num item e depois no lugar de destino. O toque
 * duplo é o que funciona também no teclado.
 */
@Component({
  selector: 'app-harbor-board-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HarborKitchen],
  templateUrl: './harbor-board-page.html',
  styleUrl: './harbor-board-page.scss',
})
export class HarborBoardPage {
  private readonly store = inject(HarborStore);

  /** Casa onde o dedo ou o mouse encostou; `null` sem toque em andamento. */
  private pressedIndex: number | null = null;

  protected readonly energyCost = GENERATOR_ENERGY_COST;
  protected readonly selectedIndex = signal<number | null>(null);

  protected readonly generators = computed<readonly GeneratorView[]>(() => {
    const state = this.store.state();

    return HARBOR_GENERATORS.map((generator) => ({
      generator,
      isUnlocked: isGeneratorUnlocked(state, generator.chainId),
    }));
  });

  protected readonly cells = computed<readonly CellView[]>(() => {
    const board = this.store.state().board;
    const selectedIndex = this.selectedIndex();
    const selected = selectedIndex === null ? null : board[selectedIndex];

    return board.map((item, index) => ({
      index,
      emoji: item ? itemStage(item).emoji : '',
      label: `Casa ${index + 1}: ${item ? describeItem(item) : 'vazia'}`,
      isSelected: index === selectedIndex,
      isMatch: selected !== null && item !== null && index !== selectedIndex && canMerge(selected, item),
    }));
  });

  protected readonly selection = computed<SelectionView | null>(() => {
    const index = this.selectedIndex();
    const item = index === null ? null : this.store.state().board[index];

    if (index === null || !item) {
      return null;
    }

    const stage = itemStage(item);
    const maxLevel = maxLevelOf(item.chainId);
    const next = item.level < maxLevel ? itemStage({ chainId: item.chainId, level: item.level + 1 }) : null;

    return {
      index,
      emoji: stage.emoji,
      name: stage.name,
      levelText: `${itemChain(item.chainId).label}: nível ${item.level} de ${maxLevel}`,
      nextText: next ? `Junte dois para fazer: ${next.emoji} ${next.name}` : 'Este é o maior nível!',
      reward: collectReward(item),
    };
  });

  protected readonly describeReward = describeReward;

  protected useGenerator(chainId: IngredientChainId): void {
    this.store.useGenerator(chainId);
  }

  protected press(index: number): void {
    this.pressedIndex = index;
  }

  /** Soltou na mesma casa: é um toque. Soltou em outra, levando um item: é um arraste. */
  protected release(event: PointerEvent): void {
    const from = this.pressedIndex;
    const to = cellIndexAt(event.clientX, event.clientY);

    this.pressedIndex = null;

    if (from === null || to === null) {
      return;
    }

    if (to === from) {
      this.tapCell(from);
      return;
    }

    if (this.store.state().board[from]) {
      this.selectedIndex.set(null);
      this.store.move(from, to);
    }
  }

  protected cancelPress(): void {
    this.pressedIndex = null;
  }

  /**
   * O ponteiro já foi tratado no `pointerup`; aqui só chega o clique do
   * teclado (Enter ou espaço), que o navegador marca com `detail` zero.
   */
  protected handleKeyboardClick(index: number, event: MouseEvent): void {
    if (event.detail === 0) {
      this.tapCell(index);
    }
  }

  /**
   * Toque numa casa: escolhe o item; com um já escolhido, junta com o igual
   * ou leva para a casa vazia. Tocar de novo num prêmio escolhido coleta.
   */
  private tapCell(index: number): void {
    const board = this.store.state().board;
    const selectedIndex = this.selectedIndex();
    const item = board[index];
    const selected = selectedIndex === null ? null : board[selectedIndex];

    if (selectedIndex === null || !selected) {
      this.selectedIndex.set(item ? index : null);
      return;
    }

    if (selectedIndex === index) {
      this.collectOrRelease(index);
      return;
    }

    if (item && !canMerge(selected, item)) {
      this.selectedIndex.set(index);
      return;
    }

    // Aqui a casa ou está vazia, ou tem um igual: depois da junção, o item novo fica escolhido.
    this.store.move(selectedIndex, index);
    this.selectedIndex.set(item ? index : null);
  }

  protected collect(index: number): void {
    if (this.store.collect(index)) {
      this.selectedIndex.set(null);
    }
  }

  private collectOrRelease(index: number): void {
    const item = this.store.state().board[index];

    if (item && collectReward(item)) {
      this.collect(index);
      return;
    }

    this.selectedIndex.set(null);
  }
}

function describeItem(item: BoardItem): string {
  return `${itemStage(item).name}, nível ${item.level}`;
}

/** Casa do tabuleiro debaixo do ponto, pelo atributo `data-cell`. */
function cellIndexAt(x: number, y: number): number | null {
  const cell = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]');
  const index = cell ? Number(cell.dataset['cell']) : Number.NaN;

  return Number.isInteger(index) ? index : null;
}
