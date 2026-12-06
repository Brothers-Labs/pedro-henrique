import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { paintBlockPreview } from '../../art/item-icons';
import { applyTool, BLANK_COLOR, clearDesign, createBlankDesign, type PaintTool, visibleGrid } from '../../block-editor/block-design';
import { canRedo, canUndo, createHistory, currentStep, type EditHistory, pushStep, redo, undo } from '../../block-editor/edit-history';
import { GRID_SIZE, type GridPoint } from '../../block-editor/pixel-grid';
import { CraftPageFrame } from '../../components/craft-page-frame/craft-page-frame';
import { customBlockDefinition } from '../../content/custom-block-content';
import {
  type BlockDesign,
  CUSTOM_BLOCK_NAME_MAX_LENGTH,
  type CustomBlock,
  type CustomBlockKind,
  type FaceOption,
  MAX_CUSTOM_BLOCKS,
} from '../../models/custom-block.model';
import { CustomBlocksService, type SaveCustomBlockResult } from '../../services/custom-blocks.service';

interface NamedChoice<TValue> {
  readonly value: TValue;
  readonly label: string;
  readonly emoji: string;
}

const FACE_OPTIONS: readonly NamedChoice<FaceOption>[] = [
  { value: 'all', label: 'O bloco todo', emoji: '🧊' },
  { value: 'top', label: 'Só o topo', emoji: '⬆️' },
  { value: 'sides', label: 'Só os lados', emoji: '↔️' },
];

/** O que o bloco pintado vira no jogo. */
const KINDS: readonly NamedChoice<CustomBlockKind>[] = [
  { value: 'block', label: 'Bloco', emoji: '🧱' },
  { value: 'piston', label: 'Pistão', emoji: '🗜️' },
];

const TOOLS: readonly NamedChoice<PaintTool>[] = [
  { value: 'brush', label: 'Pincel', emoji: '🖌️' },
  { value: 'eraser', label: 'Borracha', emoji: '🧽' },
  { value: 'bucket', label: 'Balde', emoji: '🪣' },
];

/** Cores fortes e fáceis de nomear; o primeiro é o branco do fundo, o mesmo da borracha. */
const PALETTE: readonly { readonly color: string; readonly name: string }[] = [
  { color: BLANK_COLOR, name: 'Branco' },
  { color: '#b9c3cf', name: 'Cinza-claro' },
  { color: '#7d8590', name: 'Cinza' },
  { color: '#1f1f24', name: 'Preto' },
  { color: '#8a5a32', name: 'Marrom' },
  { color: '#f5d0a9', name: 'Bege' },
  { color: '#e53935', name: 'Vermelho' },
  { color: '#fb8c00', name: 'Laranja' },
  { color: '#fdd835', name: 'Amarelo' },
  { color: '#8bc34a', name: 'Verde-claro' },
  { color: '#2e7d32', name: 'Verde' },
  { color: '#4fc3f7', name: 'Azul-claro' },
  { color: '#1e63d6', name: 'Azul' },
  { color: '#7e57c2', name: 'Roxo' },
  { color: '#f06292', name: 'Rosa' },
  { color: '#d4a017', name: 'Dourado' },
];

const STARTING_COLOR = '#e53935';

/** Pixels da prévia em perspectiva: o desenho de 16 ampliado seis vezes. */
const PREVIEW_SIZE = 96;

/** Os blocos da lista aparecem menores, como na mochila. */
const LIST_PREVIEW_SIZE = 48;

type Panel = 'option' | 'color';

interface Feedback {
  readonly text: string;
  readonly isProblem: boolean;
}

/**
 * "Criar bloco": a criança pinta um bloco de 16 × 16 pixels, dá um nome e
 * guarda no aparelho. O bloco guardado vira bloco de verdade no jogo.
 *
 * A tela só junta as peças: o desenho, as ferramentas e o histórico são
 * funções puras de `block-editor/`, e guardar é com o `CustomBlocksService`.
 */
@Component({
  selector: 'app-craft-block-editor-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CraftPageFrame],
  templateUrl: './craft-block-editor-page.html',
  styleUrl: './craft-block-editor-page.scss',
})
export class CraftBlockEditorPage {
  private readonly customBlocks = inject(CustomBlocksService);

  protected readonly faceOptions = FACE_OPTIONS;
  protected readonly kinds = KINDS;
  protected readonly tools = TOOLS;
  protected readonly palette = PALETTE;
  protected readonly maxBlocks = MAX_CUSTOM_BLOCKS;
  protected readonly nameMaxLength = CUSTOM_BLOCK_NAME_MAX_LENGTH;

  protected readonly faceOption = signal<FaceOption>('all');
  protected readonly kind = signal<CustomBlockKind>('block');
  protected readonly tool = signal<PaintTool>('brush');
  protected readonly color = signal(STARTING_COLOR);
  protected readonly openPanel = signal<Panel | null>(null);
  protected readonly name = signal('');
  protected readonly editingId = signal<string | null>(null);
  protected readonly feedback = signal<Feedback | null>(null);
  protected readonly pendingDeletion = signal<string | null>(null);

  private readonly history = signal<EditHistory<BlockDesign>>(createHistory(createBlankDesign()));
  /** O traço em andamento: só vira passo do histórico quando o dedo sai do quadro. */
  private readonly stroke = signal<BlockDesign | null>(null);
  private lastPoint: GridPoint | null = null;

  protected readonly design = computed(() => this.stroke() ?? currentStep(this.history()));
  protected readonly cells = computed(() => visibleGrid(this.design(), this.faceOption()));
  protected readonly canUndo = computed(() => canUndo(this.history()));
  protected readonly canRedo = computed(() => canRedo(this.history()));
  protected readonly faceLabel = computed(() => labelOf(FACE_OPTIONS, this.faceOption()));
  protected readonly colorName = computed(() => PALETTE.find((entry) => entry.color === this.color())?.name ?? '');
  protected readonly preview = computed(() => previewUrl(this.design(), PREVIEW_SIZE));
  protected readonly savedBlocks = computed(() =>
    this.customBlocks.blocks().map((block) => ({ block, preview: previewUrl(block.design, LIST_PREVIEW_SIZE) })),
  );
  protected readonly isFull = computed(() => this.editingId() === null && !this.customBlocks.canCreate());
  protected readonly namePlaceholder = computed(() => {
    const editing = this.editingId();

    return (editing ? this.customBlocks.find(editing)?.name : null) ?? this.customBlocks.suggestedName();
  });

  protected togglePanel(panel: Panel): void {
    this.openPanel.update((open) => (open === panel ? null : panel));
  }

  protected chooseFaceOption(option: FaceOption): void {
    this.faceOption.set(option);
    this.openPanel.set(null);
  }

  /** Quem escolhe uma cor quer pintar com ela: a borracha volta a ser pincel. */
  protected chooseColor(color: string): void {
    this.color.set(color);
    this.openPanel.set(null);

    if (this.tool() === 'eraser') {
      this.tool.set('brush');
    }
  }

  protected chooseTool(tool: PaintTool): void {
    this.tool.set(tool);
    this.openPanel.set(null);
  }

  protected undo(): void {
    this.history.update(undo);
  }

  protected redo(): void {
    this.history.update(redo);
  }

  protected clear(): void {
    this.commit(clearDesign(currentStep(this.history()), this.faceOption()));
  }

  protected startStroke(event: PointerEvent): void {
    const point = pointOnBoard(event);

    if (!point) {
      return;
    }

    event.preventDefault();
    this.openPanel.set(null);

    const current = currentStep(this.history());

    // O balde enche a área de uma vez: não tem traço para arrastar.
    if (this.tool() === 'bucket') {
      this.commit(applyTool(current, this.faceOption(), 'bucket', this.color(), point, point));
      return;
    }

    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.lastPoint = point;
    this.stroke.set(applyTool(current, this.faceOption(), this.tool(), this.color(), point, point));
  }

  protected continueStroke(event: PointerEvent): void {
    const stroke = this.stroke();
    const from = this.lastPoint;
    const to = pointOnBoard(event);

    if (!stroke || !from || !to || (to.x === from.x && to.y === from.y)) {
      return;
    }

    this.lastPoint = to;
    this.stroke.set(applyTool(stroke, this.faceOption(), this.tool(), this.color(), from, to));
  }

  protected endStroke(): void {
    const stroke = this.stroke();

    this.stroke.set(null);
    this.lastPoint = null;

    if (stroke) {
      this.commit(stroke);
    }
  }

  protected updateName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  protected save(event: SubmitEvent): void {
    event.preventDefault();

    const design = currentStep(this.history());
    const editing = this.editingId();
    const kind = this.kind();
    const result = editing
      ? this.customBlocks.update(editing, this.name(), design, kind)
      : this.customBlocks.create(this.name(), design, kind);

    this.feedback.set(feedbackFor(result));

    if (result.type === 'saved') {
      this.editingId.set(result.block.id);
      this.name.set(result.block.name);
    }
  }

  /** Abre um bloco guardado para pintar de novo; o histórico começa nele. */
  protected edit(block: CustomBlock): void {
    this.history.set(createHistory(block.design));
    this.editingId.set(block.id);
    this.name.set(block.name);
    this.kind.set(block.kind);
    this.feedback.set(null);
  }

  protected startNewBlock(): void {
    this.history.set(createHistory(createBlankDesign()));
    this.editingId.set(null);
    this.name.set('');
    this.kind.set('block');
    this.feedback.set(null);
  }

  protected chooseKind(kind: CustomBlockKind): void {
    this.kind.set(kind);
    this.feedback.set(null);
  }

  protected askDeletion(id: string): void {
    this.pendingDeletion.set(id);
  }

  protected cancelDeletion(): void {
    this.pendingDeletion.set(null);
  }

  /** Apagar o bloco aberto não apaga o desenho da tela: salvar de novo o guarda como bloco novo. */
  protected confirmDeletion(id: string): void {
    this.pendingDeletion.set(null);

    if (!this.customBlocks.remove(id)) {
      this.feedback.set({ text: 'Não deu para apagar o bloco agora. Tente de novo daqui a pouquinho.', isProblem: true });
      return;
    }

    if (this.editingId() === id) {
      this.editingId.set(null);
      this.name.set('');
    }

    this.feedback.set({ text: 'Bloco apagado.', isProblem: false });
  }

  private commit(design: BlockDesign): void {
    this.history.update((history) => pushStep(history, design));
    this.feedback.set(null);
  }
}

/** O quadradinho sob o dedo; fora do quadro (o dedo arrastado para longe), o da beirada mais perto. */
function pointOnBoard(event: PointerEvent): GridPoint | null {
  const board = event.currentTarget as HTMLElement;
  const rect = board.getBoundingClientRect();

  if (rect.width === 0 || rect.height === 0) {
    return null;
  }

  const toCell = (offset: number, length: number): number =>
    Math.min(GRID_SIZE - 1, Math.max(0, Math.floor((offset / length) * GRID_SIZE)));

  return { x: toCell(event.clientX - rect.left, rect.width), y: toCell(event.clientY - rect.top, rect.height) };
}

function previewUrl(design: BlockDesign, size: number): string {
  const block = customBlockDefinition({ id: 'preview', name: '', kind: 'block', design });

  return paintBlockPreview(block, size).toDataURL('image/png');
}

function labelOf<TValue>(choices: readonly NamedChoice<TValue>[], value: TValue): string {
  return choices.find((choice) => choice.value === value)?.label ?? '';
}

function feedbackFor(result: SaveCustomBlockResult): Feedback {
  switch (result.type) {
    case 'saved':
      return { text: `Pronto! "${result.block.name}" está na mochila do modo Criativo.`, isProblem: false };
    case 'full':
      return { text: `Já tem ${MAX_CUSTOM_BLOCKS} blocos pintados. Apague um para criar outro.`, isProblem: true };
    case 'storage-error':
      return { text: 'Não deu para guardar o bloco agora. Tente de novo daqui a pouquinho.', isProblem: true };
  }
}
