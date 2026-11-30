import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { DRAWING_COLORS, DRAWING_STAMPS } from '../../../../core/data/drawing.data';
import type { DrawingPoint } from '../../../../core/models/drawing.model';
import { canvasToPngBlob, downloadBlob, toImageFileName } from '../../../../core/utils/canvas-image';
import { isFarEnough, toPaperPoint } from '../../engine/drawing.logic';
import {
  MAX_PAINT_HISTORY,
  MAX_PAPERS,
  PAINT_HEIGHT,
  PAINT_SIZES,
  PAINT_STAMP_RATIO,
  PAINT_TOOLS,
  PAINT_WIDTH,
} from '../../data/paint.data';
import { copyImageToClipboard, imageFromPasteEvent, readImageFromClipboard } from '../../engine/paint-clipboard';
import { readPaintDraft, writePaintDraft } from '../../engine/paint-draft';
import {
  canRedo,
  canUndo,
  createPaintHistory,
  currentMarks,
  pushPaintStep,
  redoPaintStep,
  undoPaintStep,
} from '../../engine/paint-history';
import { PaintImageStore, preparePastedImage } from '../../engine/paint-images';
import {
  addPaper,
  canAddPaper,
  createPaintPapers,
  currentPaper,
  discardPaper,
  selectPaper,
  updateCurrentPaper,
} from '../../engine/paint-papers';
import {
  type FreehandMark,
  mirrorMark,
  paintFreehandPoint,
  paintPaintMark,
  paintPaintMarks,
  paintShape,
  pickColorAt,
  strokeColorFor,
  strokeSizeFor,
} from '../../engine/paint-render';
import { cycleShape, isShapeTool, type PaintShortcut, paintShortcutFor } from '../../engine/paint-shortcuts';
import type { PaintHistory, PaintMark, PaintTool, ShapeMark } from '../../models/paint.model';
import { PaintToolbox } from '../paint-toolbox/paint-toolbox';

/** Espera antes de gravar o rascunho, para não escrever a cada traço. */
const DRAFT_SAVE_DELAY_IN_MS = 900;

/** Tempo que um botão perigoso fica pedindo confirmação. */
const CONFIRM_TIMEOUT_IN_MS = 4000;

/** Figura menor que isso foi um toque sem querer, não um desenho. */
const MIN_SHAPE_SIZE = 3;

/** Gesto em andamento: a marca cresce enquanto o mesmo dedo arrasta. */
interface PaintGesture {
  readonly pointerId: number;
  readonly mark: FreehandMark | ShapeMark;
}

/** Ações que pedem um segundo toque antes de apagar alguma coisa. */
type ConfirmableAction = 'clear' | 'discard-paper';

/** O que o estúdio entrega para quem sabe guardar o quadro. */
export interface PaintingToKeep {
  readonly blob: Blob;
  readonly title: string;
}

/**
 * Estúdio do Pedro Paint: a folha, os gestos, os papéis e o histórico.
 *
 * São duas camadas de canvas. A de baixo é o quadro; a de cima só mostra a
 * figura enquanto o dedo arrasta e é limpa a cada movimento — sem ela, cada
 * quadro do arrasto deixaria um retângulo pintado na folha.
 *
 * A folha tem resolução fixa e é exibida esticada por CSS: o traço sai igual
 * em qualquer tela, e o PNG guardado tem sempre o mesmo tamanho.
 */
@Component({
  selector: 'app-paint-studio',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PaintToolbox],
  templateUrl: './paint-studio.html',
  styleUrl: './paint-studio.scss',
  host: {
    '(document:keydown)': 'handleShortcut($event)',
    '(document:paste)': 'handlePaste($event)',
  },
})
export class PaintStudio {
  readonly saved = output<PaintingToKeep>();

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly preview = viewChild.required<ElementRef<HTMLCanvasElement>>('preview');
  private context: CanvasRenderingContext2D | null = null;
  private previewContext: CanvasRenderingContext2D | null = null;
  private readonly images = new PaintImageStore();

  private gesture: PaintGesture | null = null;
  private draftTimeout: ReturnType<typeof setTimeout> | null = null;
  private confirmTimeout: ReturnType<typeof setTimeout> | null = null;
  private hasWarnedAboutDraft = false;

  protected readonly paperWidth = PAINT_WIDTH;
  protected readonly paperHeight = PAINT_HEIGHT;

  protected readonly tool = signal<PaintTool>('pincel');
  protected readonly color = signal(DRAWING_COLORS[0].value);
  protected readonly size = signal(PAINT_SIZES[1].value);
  protected readonly isFilled = signal(false);
  protected readonly isMirrored = signal(false);
  protected readonly stamp = signal(DRAWING_STAMPS[0]);

  protected readonly title = signal('');
  protected readonly isSaving = signal(false);
  protected readonly statusMessage = signal('');
  protected readonly confirming = signal<ConfirmableAction | null>(null);

  private readonly papers = signal(createPaintPapers());
  private readonly history = computed(() => currentPaper(this.papers()));

  protected readonly marks = computed(() => currentMarks(this.history()));
  protected readonly canUndo = computed(() => canUndo(this.history()));
  protected readonly canRedo = computed(() => canRedo(this.history()));
  protected readonly isEmpty = computed(() => this.marks().length === 0);

  protected readonly paperNumbers = computed(() => this.papers().papers.map((_, index) => index + 1));
  protected readonly paperIndex = computed(() => this.papers().index);
  protected readonly canAddPaper = computed(() => canAddPaper(this.papers(), MAX_PAPERS));
  /** Só um papel em branco na mesa: não há o que descartar. */
  protected readonly canDiscardPaper = computed(() => this.papers().papers.length > 1 || !this.isEmpty());

  constructor() {
    afterNextRender(() => this.setUpCanvas());

    inject(DestroyRef).onDestroy(() => {
      this.clearDraftTimer();
      this.clearConfirmTimer();
    });
  }

  /* Gestos ----------------------------------------------------------------- */

  protected startGesture(event: PointerEvent): void {
    // Um segundo dedo no meio do traço é ignorado, e o botão direito do mouse também.
    if (!this.context || this.gesture || event.button > 0) {
      return;
    }

    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);

    const point = this.toPaper(event);
    const tool = this.tool();
    const color = this.color();
    const size = this.size();

    if (tool === 'conta-gotas') {
      this.copyColorAt(point);
      return;
    }

    if (tool === 'balde') {
      this.commit(this.withMirror({ kind: 'balde', color, point }));
      return;
    }

    if (tool === 'carimbo') {
      this.commit(this.withMirror({ kind: 'carimbo', emoji: this.stamp(), size: size * PAINT_STAMP_RATIO, point }));
      return;
    }

    if (isShapeTool(tool)) {
      this.gesture = {
        pointerId: event.pointerId,
        mark: { kind: 'forma', shape: tool, color, size, isFilled: this.isFilled(), from: point, to: point },
      };
      return;
    }

    if (tool === 'spray') {
      this.beginFreehand(event.pointerId, { kind: 'spray', color, size, seed: createSeed(), points: [point] });
      return;
    }

    this.beginFreehand(event.pointerId, {
      kind: 'traco',
      tool,
      color: strokeColorFor(tool, color),
      size: strokeSizeFor(tool, size),
      points: [point],
    });
  }

  protected continueGesture(event: PointerEvent): void {
    const gesture = this.gesture;

    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }

    const point = this.toPaper(event);

    if (gesture.mark.kind === 'forma') {
      this.gesture = { ...gesture, mark: { ...gesture.mark, to: point } };
      this.drawShapePreview();
      return;
    }

    const lastPoint = gesture.mark.points.at(-1);

    if (lastPoint && !isFarEnough(lastPoint, point)) {
      return;
    }

    const mark: FreehandMark = { ...gesture.mark, points: [...gesture.mark.points, point] };

    this.gesture = { ...gesture, mark };
    this.paintFreehandTip(mark);
  }

  protected endGesture(event: PointerEvent): void {
    const gesture = this.gesture;

    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }

    this.gesture = null;
    this.clearPreview();

    if (gesture.mark.kind !== 'forma') {
      // O rastro já está na folha: só o histórico precisa ser atualizado.
      this.pushHistory([...this.marks(), ...this.withMirror(gesture.mark)]);
      return;
    }

    if (isTooSmall(gesture.mark)) {
      return;
    }

    this.commit(this.withMirror(gesture.mark));
  }

  /* Histórico -------------------------------------------------------------- */

  protected undo(): void {
    if (!this.canUndo()) {
      return;
    }

    this.updateHistory(undoPaintStep);
    this.repaint();
    this.announce('Desfeito.');
  }

  protected redo(): void {
    if (!this.canRedo()) {
      return;
    }

    this.updateHistory(redoPaintStep);
    this.repaint();
    this.announce('Refeito.');
  }

  /**
   * Limpar pede confirmação e continua sendo desfazível: apagar sem querer
   * um quadro que levou meia hora seria o pior erro possível desta tela.
   */
  protected clear(): void {
    if (this.isEmpty() || !this.confirm('clear')) {
      return;
    }

    this.pushHistory([]);
    this.repaint();
    this.announce('Folha limpa. Dá para desfazer.');
  }

  /* Papéis ----------------------------------------------------------------- */

  protected addPaper(): void {
    if (!this.canAddPaper()) {
      this.announce(`Já tem ${MAX_PAPERS} papéis na mesa. Descarte um para pegar outro.`);
      return;
    }

    this.cancelGesture();
    this.papers.update((papers) => addPaper(papers, MAX_PAPERS));
    this.repaint();
    this.announcePaper('Papel novo na mesa');
  }

  /** O papel com desenho só sai no segundo toque: descartar não dá para desfazer. */
  protected discardPaper(): void {
    if (!this.canDiscardPaper() || (!this.isEmpty() && !this.confirm('discard-paper'))) {
      return;
    }

    this.cancelGesture();
    this.papers.update(discardPaper);
    this.repaint();
    this.announcePaper('Papel descartado');
  }

  protected selectPaper(index: number): void {
    if (index === this.paperIndex()) {
      return;
    }

    this.cancelGesture();
    this.papers.update((papers) => selectPaper(papers, index));
    this.repaint();
    this.announcePaper('Mudou de papel');
  }

  /* Teclado e área de transferência ---------------------------------------- */

  /**
   * Ctrl+Z desfaz, Ctrl+Y ou Ctrl+Shift+Z refaz, Ctrl+C copia a imagem,
   * Ctrl+N pega papel novo, Ctrl+K e Ctrl+Shift+K trocam de forma e Alt+F4
   * descarta o papel. Nada disso vale enquanto a criança escreve o nome.
   */
  protected handleShortcut(event: KeyboardEvent): void {
    const shortcut = paintShortcutFor(event);

    if (!shortcut || isTypingTarget(event.target) || (shortcut === 'copy-image' && hasSelectedText())) {
      return;
    }

    event.preventDefault();
    this.runShortcut(shortcut);
  }

  /** Ctrl+V com imagem copiada cola a imagem no meio da folha. */
  protected handlePaste(event: ClipboardEvent): void {
    if (isTypingTarget(event.target)) {
      return;
    }

    const image = imageFromPasteEvent(event);

    if (!image) {
      return;
    }

    event.preventDefault();
    void this.pasteImage(image);
  }

  protected async copyImage(): Promise<void> {
    const blob = await canvasToPngBlob(this.canvas().nativeElement);
    const isCopied = blob !== null && (await copyImageToClipboard(blob));

    this.announce(
      isCopied ? 'Imagem copiada! Cole com Ctrl+V.' : 'Este aparelho não deixou copiar a imagem. Use o botão Baixar.',
    );
  }

  /** O botão de colar lê a área de transferência; o navegador pode pedir permissão. */
  protected async pasteFromClipboard(): Promise<void> {
    const image = await readImageFromClipboard();

    if (!image) {
      this.announce('Não achei imagem copiada. Copie uma imagem e tente de novo, ou use Ctrl+V.');
      return;
    }

    await this.pasteImage(image);
  }

  /* Guardar ---------------------------------------------------------------- */

  protected async save(): Promise<void> {
    if (this.isEmpty() || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);

    try {
      const blob = await canvasToPngBlob(this.canvas().nativeElement);

      if (!blob) {
        this.announce('Não deu para preparar o quadro. Tente de novo.');
        return;
      }

      this.saved.emit({ blob, title: this.title() });
      this.title.set('');
    } finally {
      this.isSaving.set(false);
    }
  }

  /** Baixa o quadro como PNG, para imprimir ou mandar para alguém. */
  protected async download(): Promise<void> {
    if (this.isEmpty()) {
      return;
    }

    const blob = await canvasToPngBlob(this.canvas().nativeElement);

    if (!blob) {
      this.announce('Não deu para preparar o arquivo. Tente de novo.');
      return;
    }

    downloadBlob(blob, toImageFileName(this.title(), 'pedro-paint'));
    this.announce('Arquivo baixado.');
  }

  /* Interno ---------------------------------------------------------------- */

  private setUpCanvas(): void {
    this.context = this.canvas().nativeElement.getContext('2d', { willReadFrequently: true });
    this.previewContext = this.preview().nativeElement.getContext('2d');

    const draft = readPaintDraft(localStorage);

    if (draft.papers.some((marks) => marks.length > 0)) {
      this.papers.set(createPaintPapers(draft.papers.map((marks) => createPaintHistory(marks)), draft.index));
      this.announce('Seu quadro anterior voltou.');
    }

    this.repaint();
    // As imagens coladas carregam depois; a folha é repintada quando chegam.
    void this.loadDraftImages(draft.papers.flat());
  }

  private async loadDraftImages(marks: readonly PaintMark[]): Promise<void> {
    if (!marks.some((mark) => mark.kind === 'imagem')) {
      return;
    }

    await this.images.loadFrom(marks);
    this.paintSheet();
  }

  private runShortcut(shortcut: PaintShortcut): void {
    switch (shortcut) {
      case 'undo':
        this.undo();
        return;
      case 'redo':
        this.redo();
        return;
      case 'copy-image':
        void this.copyImage();
        return;
      case 'new-paper':
        this.addPaper();
        return;
      case 'discard-paper':
        this.discardPaper();
        return;
      case 'next-shape':
      case 'previous-shape':
        this.switchShape(shortcut === 'next-shape' ? 1 : -1);
        return;
    }
  }

  private switchShape(step: 1 | -1): void {
    const shape = cycleShape(this.tool(), step);

    this.tool.set(shape);
    this.announce(PAINT_TOOLS.find((option) => option.id === shape)?.hint ?? '');
  }

  private copyColorAt(point: DrawingPoint): void {
    if (!this.context) {
      return;
    }

    this.color.set(pickColorAt(this.context, point));
    // Pegou a cor para pintar com ela: o pincel volta para a mão.
    this.tool.set('pincel');
    this.announce('Cor copiada! Agora é só pintar.');
  }

  private async pasteImage(blob: Blob): Promise<void> {
    try {
      const pasted = await preparePastedImage(blob, PAINT_WIDTH, PAINT_HEIGHT);

      if (!pasted) {
        this.announce('Essa imagem é grande demais para colar aqui.');
        return;
      }

      this.images.add(pasted.mark.src, pasted.image);
      this.commit([pasted.mark]);
      this.announce('Imagem colada!');
    } catch (error) {
      console.error('Pedro Paint: a imagem colada não pôde ser aberta.', error);
      this.announce('Não deu para abrir essa imagem. Tente outra.');
    }
  }

  private beginFreehand(pointerId: number, mark: FreehandMark): void {
    this.gesture = { pointerId, mark };
    this.paintFreehandTip(mark);
  }

  /** Pinta só o ponto novo do rastro, e o reflexo dele com o espelho ligado. */
  private paintFreehandTip(mark: FreehandMark): void {
    const context = this.context;

    if (!context) {
      return;
    }

    const index = mark.points.length - 1;

    for (const reflected of this.withMirror(mark)) {
      if (reflected.kind === 'traco' || reflected.kind === 'spray') {
        paintFreehandPoint(context, reflected, index);
      }
    }
  }

  private drawShapePreview(): void {
    const context = this.previewContext;
    const mark = this.gesture?.mark;

    if (!context || mark?.kind !== 'forma') {
      return;
    }

    context.clearRect(0, 0, PAINT_WIDTH, PAINT_HEIGHT);

    for (const shape of this.withMirror(mark)) {
      if (shape.kind === 'forma') {
        paintShape(context, shape);
      }
    }
  }

  private clearPreview(): void {
    this.previewContext?.clearRect(0, 0, PAINT_WIDTH, PAINT_HEIGHT);
  }

  /** Trocar de papel no meio de um traço deixaria o traço pela metade no papel errado. */
  private cancelGesture(): void {
    this.gesture = null;
    this.clearPreview();
  }

  /** A marca e, com o espelho ligado, o reflexo dela do outro lado da folha. */
  private withMirror(mark: PaintMark): readonly PaintMark[] {
    return this.isMirrored() ? [mark, mirrorMark(mark, PAINT_WIDTH)] : [mark];
  }

  private toPaper(event: PointerEvent): DrawingPoint {
    const bounds = this.canvas().nativeElement.getBoundingClientRect();

    return toPaperPoint(event.clientX, event.clientY, bounds, PAINT_WIDTH, PAINT_HEIGHT);
  }

  /** Pinta marcas novas na folha e grava o passo no histórico. */
  private commit(marks: readonly PaintMark[]): void {
    const context = this.context;

    if (!context) {
      return;
    }

    for (const mark of marks) {
      paintPaintMark(context, mark, this.images.lookup);
    }

    this.pushHistory([...this.marks(), ...marks]);
  }

  private pushHistory(marks: readonly PaintMark[]): void {
    this.updateHistory((history) => pushPaintStep(history, marks, MAX_PAINT_HISTORY));
    this.scheduleDraftSave();
  }

  private updateHistory(update: (history: PaintHistory) => PaintHistory): void {
    this.papers.update((papers) => updateCurrentPaper(papers, update));
  }

  private repaint(): void {
    this.paintSheet();
    this.scheduleDraftSave();
  }

  private paintSheet(): void {
    if (this.context) {
      paintPaintMarks(this.context, this.marks(), PAINT_WIDTH, PAINT_HEIGHT, this.images.lookup);
    }
  }

  /** Primeiro toque arma a ação; o segundo, antes do tempo acabar, confirma. */
  private confirm(action: ConfirmableAction): boolean {
    this.clearConfirmTimer();

    if (this.confirming() === action) {
      this.confirming.set(null);
      return true;
    }

    this.confirming.set(action);
    this.confirmTimeout = setTimeout(() => this.confirming.set(null), CONFIRM_TIMEOUT_IN_MS);
    return false;
  }

  private scheduleDraftSave(): void {
    this.clearDraftTimer();
    this.draftTimeout = setTimeout(() => this.saveDraft(), DRAFT_SAVE_DELAY_IN_MS);
  }

  private saveDraft(): void {
    const papers = this.papers();
    const isSaved = writePaintDraft(localStorage, {
      papers: papers.papers.map((history) => currentMarks(history)),
      index: papers.index,
    });

    // Avisa uma vez só: o quadro continua valendo enquanto a página estiver aberta.
    if (!isSaved && !this.hasWarnedAboutDraft) {
      this.hasWarnedAboutDraft = true;
      this.announce('Este aparelho não guardou o rascunho. Guarde o quadro antes de sair.');
    }
  }

  private announce(message: string): void {
    this.statusMessage.set(message);
  }

  private announcePaper(prefix: string): void {
    this.announce(`${prefix}: papel ${this.paperIndex() + 1} de ${this.paperNumbers().length}.`);
  }

  private clearDraftTimer(): void {
    if (this.draftTimeout !== null) {
      clearTimeout(this.draftTimeout);
      this.draftTimeout = null;
    }
  }

  private clearConfirmTimer(): void {
    if (this.confirmTimeout !== null) {
      clearTimeout(this.confirmTimeout);
      this.confirmTimeout = null;
    }
  }
}

function createSeed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

function isTooSmall(mark: ShapeMark): boolean {
  return Math.hypot(mark.to.x - mark.from.x, mark.to.y - mark.from.y) < MIN_SHAPE_SIZE;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

/** Ctrl+C com texto marcado na página é para copiar o texto, não o quadro. */
function hasSelectedText(): boolean {
  return (window.getSelection()?.toString() ?? '') !== '';
}
