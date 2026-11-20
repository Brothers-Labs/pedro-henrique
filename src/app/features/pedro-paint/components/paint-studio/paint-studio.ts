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
import { isFarEnough, toPaperPoint } from '../../../drawings/drawing.logic';
import {
  MAX_PAINT_HISTORY,
  PAINT_HEIGHT,
  PAINT_SIZES,
  PAINT_STAMP_RATIO,
  PAINT_WIDTH,
} from '../../data/paint.data';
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
import {
  type FreehandMark,
  mirrorMark,
  paintFreehandPoint,
  paintPaintMark,
  paintPaintMarks,
  paintShape,
  strokeColorFor,
  strokeSizeFor,
} from '../../engine/paint-render';
import type { PaintMark, PaintTool, ShapeMark } from '../../models/paint.model';
import { PaintToolbox } from '../paint-toolbox/paint-toolbox';

/** Espera antes de gravar o rascunho, para não escrever a cada traço. */
const DRAFT_SAVE_DELAY_IN_MS = 900;

/** Tempo que o botão de limpar fica pedindo confirmação. */
const CONFIRM_TIMEOUT_IN_MS = 4000;

/** Figura menor que isso foi um toque sem querer, não um desenho. */
const MIN_SHAPE_SIZE = 3;

/** Gesto em andamento: a marca cresce enquanto o mesmo dedo arrasta. */
interface PaintGesture {
  readonly pointerId: number;
  readonly mark: FreehandMark | ShapeMark;
}

/** O que o estúdio entrega para quem sabe guardar o quadro. */
export interface PaintingToKeep {
  readonly blob: Blob;
  readonly title: string;
}

/**
 * Estúdio do Pedro Paint: a folha, os gestos e o histórico.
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
  host: { '(document:keydown)': 'handleShortcut($event)' },
})
export class PaintStudio {
  readonly saved = output<PaintingToKeep>();

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly preview = viewChild.required<ElementRef<HTMLCanvasElement>>('preview');
  private context: CanvasRenderingContext2D | null = null;
  private previewContext: CanvasRenderingContext2D | null = null;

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
  protected readonly isConfirmingClear = signal(false);

  private readonly history = signal(createPaintHistory());

  protected readonly marks = computed(() => currentMarks(this.history()));
  protected readonly canUndo = computed(() => canUndo(this.history()));
  protected readonly canRedo = computed(() => canRedo(this.history()));
  protected readonly isEmpty = computed(() => this.marks().length === 0);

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

    switch (tool) {
      case 'balde':
        this.commit(this.withMirror({ kind: 'balde', color, point }));
        return;
      case 'carimbo':
        this.commit(
          this.withMirror({ kind: 'carimbo', emoji: this.stamp(), size: size * PAINT_STAMP_RATIO, point }),
        );
        return;
      case 'linha':
      case 'retangulo':
      case 'circulo':
        this.gesture = {
          pointerId: event.pointerId,
          mark: { kind: 'forma', shape: tool, color, size, isFilled: this.isFilled(), from: point, to: point },
        };
        return;
      case 'spray':
        this.beginFreehand(event.pointerId, { kind: 'spray', color, size, seed: createSeed(), points: [point] });
        return;
      default:
        this.beginFreehand(event.pointerId, {
          kind: 'traco',
          tool,
          color: strokeColorFor(tool, color),
          size: strokeSizeFor(tool, size),
          points: [point],
        });
    }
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

    this.history.update(undoPaintStep);
    this.repaint();
    this.announce('Desfeito.');
  }

  protected redo(): void {
    if (!this.canRedo()) {
      return;
    }

    this.history.update(redoPaintStep);
    this.repaint();
    this.announce('Refeito.');
  }

  /**
   * Limpar pede confirmação e continua sendo desfazível: apagar sem querer
   * um quadro que levou meia hora seria o pior erro possível desta tela.
   */
  protected clear(): void {
    if (this.isEmpty()) {
      return;
    }

    if (!this.isConfirmingClear()) {
      this.isConfirmingClear.set(true);
      this.confirmTimeout = setTimeout(() => this.isConfirmingClear.set(false), CONFIRM_TIMEOUT_IN_MS);
      return;
    }

    this.clearConfirmTimer();
    this.isConfirmingClear.set(false);
    this.pushHistory([]);
    this.repaint();
    this.announce('Folha limpa. Dá para desfazer.');
  }

  /** Ctrl+Z desfaz; Ctrl+Y ou Ctrl+Shift+Z refaz. Fora dos campos de texto. */
  protected handleShortcut(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || isTypingTarget(event.target)) {
      return;
    }

    const key = event.key.toLowerCase();
    const isRedo = key === 'y' || (key === 'z' && event.shiftKey);

    if (key !== 'z' && !isRedo) {
      return;
    }

    event.preventDefault();

    if (isRedo) {
      this.redo();
      return;
    }

    this.undo();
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

    const restored = readPaintDraft(localStorage);

    if (restored.length > 0) {
      this.history.set(createPaintHistory(restored));
      this.announce('Seu quadro anterior voltou.');
    }

    this.repaint();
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
      paintPaintMark(context, mark);
    }

    this.pushHistory([...this.marks(), ...marks]);
  }

  private pushHistory(marks: readonly PaintMark[]): void {
    this.history.update((history) => pushPaintStep(history, marks, MAX_PAINT_HISTORY));
    this.scheduleDraftSave();
  }

  private repaint(): void {
    if (this.context) {
      paintPaintMarks(this.context, this.marks(), PAINT_WIDTH, PAINT_HEIGHT);
    }

    this.scheduleDraftSave();
  }

  private scheduleDraftSave(): void {
    this.clearDraftTimer();
    this.draftTimeout = setTimeout(() => this.saveDraft(), DRAFT_SAVE_DELAY_IN_MS);
  }

  private saveDraft(): void {
    const isSaved = writePaintDraft(localStorage, this.marks());

    // Avisa uma vez só: o quadro continua valendo enquanto a página estiver aberta.
    if (!isSaved && !this.hasWarnedAboutDraft) {
      this.hasWarnedAboutDraft = true;
      this.announce('Este aparelho não guardou o rascunho. Guarde o quadro antes de sair.');
    }
  }

  private announce(message: string): void {
    this.statusMessage.set(message);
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
