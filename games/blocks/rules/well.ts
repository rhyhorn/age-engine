import { Random } from 'age';
import { PIECE_COUNT, pieceCells, pieceSize } from '../entities/pieces.ts';

export const WELL_WIDTH = 10;
export const WELL_HEIGHT = 20;

/** Сколько шагов фигура лежит на опоре, прежде чем застыть. */
const LOCK_DELAY = 30;
const SOFT_DROP_INTERVAL = 2;
const LINES_PER_LEVEL = 10;
const LINE_SCORES = [0, 100, 300, 500, 800];
/** Сколько шагов длится исчезновение собранных строк; стакан в это время стоит. */
const CLEAR_DURATION = 24;
/** Сдвиги по горизонтали, которые пробуются при повороте у стены или у блоков. */
const ROTATION_KICKS = [0, -1, 1, -2, 2];

export interface ActivePiece {
  readonly kind: number;
  readonly rotation: number;
  readonly x: number;
  readonly y: number;
}

/** Стакан: логика игры без графики и ввода. */
export class Well {
  /** 0 — пусто, иначе номер фигуры + 1. */
  private readonly cells = new Uint8Array(WELL_WIDTH * WELL_HEIGHT);
  private readonly random: Random;
  private bag: number[] = [];
  private fallTimer = 0;
  private lockTimer = 0;
  private clearTimer = 0;
  /** Собранные строки, которые сейчас исчезают. */
  clearingRows: readonly number[] = [];

  piece: ActivePiece;
  next: number;
  score = 0;
  lines = 0;
  isOver = false;

  constructor(seed: number) {
    this.random = new Random(seed);
    this.piece = this.createPiece(this.takeFromBag());
    this.next = this.takeFromBag();
  }

  get level(): number {
    return Math.floor(this.lines / LINES_PER_LEVEL);
  }

  /** Шагов на одну строку падения. */
  private get gravity(): number {
    return Math.max(48 - this.level * 5, 3);
  }

  get isClearing(): boolean {
    return this.clearingRows.length > 0;
  }

  /** Доля пройденного исчезновения строк, от 0 до 1. */
  get clearProgress(): number {
    return 1 - this.clearTimer / CLEAR_DURATION;
  }

  cell(x: number, y: number): number {
    return this.cells[y * WELL_WIDTH + x]!;
  }

  move(dx: number): void {
    this.tryPlace({ ...this.piece, x: this.piece.x + dx });
  }

  rotate(direction: 1 | -1): void {
    const rotation = (this.piece.rotation + direction + 4) % 4;
    for (const kick of ROTATION_KICKS) {
      if (this.tryPlace({ ...this.piece, rotation, x: this.piece.x + kick })) return;
    }
  }

  hardDrop(): void {
    const y = this.dropY();
    this.score += 2 * (y - this.piece.y);
    this.piece = { ...this.piece, y };
    this.lock();
  }

  /** Строка, где фигура остановится, если её уронить. */
  dropY(): number {
    let y = this.piece.y;
    while (this.fits({ ...this.piece, y: y + 1 })) y++;
    return y;
  }

  update(softDrop: boolean): void {
    if (this.isOver) return;
    if (this.isClearing) {
      this.clearTimer--;
      if (this.clearTimer === 0) this.removeClearedRows();
      return;
    }
    const below = { ...this.piece, y: this.piece.y + 1 };
    if (!this.fits(below)) {
      this.lockTimer++;
      if (this.lockTimer >= LOCK_DELAY) this.lock();
      return;
    }
    this.lockTimer = 0;
    this.fallTimer++;
    const interval = softDrop ? Math.min(SOFT_DROP_INTERVAL, this.gravity) : this.gravity;
    if (this.fallTimer < interval) return;
    this.fallTimer = 0;
    this.piece = below;
    if (softDrop) this.score++;
  }

  private tryPlace(piece: ActivePiece): boolean {
    if (!this.fits(piece)) return false;
    this.piece = piece;
    this.lockTimer = 0;
    return true;
  }

  private fits(piece: ActivePiece): boolean {
    for (const [cx, cy] of pieceCells(piece.kind, piece.rotation)) {
      const x = piece.x + cx;
      const y = piece.y + cy;
      if (x < 0 || x >= WELL_WIDTH || y >= WELL_HEIGHT) return false;
      // Над стаканом фигура может торчать: там ничего не лежит.
      if (y >= 0 && this.cell(x, y) !== 0) return false;
    }
    return true;
  }

  private lock(): void {
    const { kind, rotation, x, y } = this.piece;
    for (const [cx, cy] of pieceCells(kind, rotation)) {
      if (y + cy < 0) {
        this.isOver = true;
        continue;
      }
      this.cells[(y + cy) * WELL_WIDTH + x + cx] = kind + 1;
    }
    if (this.isOver) return;

    this.clearingRows = this.findFullRows();
    if (this.isClearing) this.clearTimer = CLEAR_DURATION;
    else this.spawnNext();
  }

  private spawnNext(): void {
    this.piece = this.createPiece(this.next);
    this.next = this.takeFromBag();
    if (!this.fits(this.piece)) this.isOver = true;
  }

  private findFullRows(): number[] {
    const rows: number[] = [];
    for (let y = 0; y < WELL_HEIGHT; y++) {
      const row = this.cells.subarray(y * WELL_WIDTH, (y + 1) * WELL_WIDTH);
      if (row.every((value) => value !== 0)) rows.push(y);
    }
    return rows;
  }

  private removeClearedRows(): void {
    let target = WELL_HEIGHT - 1;
    for (let y = WELL_HEIGHT - 1; y >= 0; y--) {
      if (this.clearingRows.includes(y)) continue;
      if (target !== y) this.cells.copyWithin(target * WELL_WIDTH, y * WELL_WIDTH, (y + 1) * WELL_WIDTH);
      target--;
    }
    this.cells.fill(0, 0, (target + 1) * WELL_WIDTH);
    const cleared = this.clearingRows.length;
    this.score += LINE_SCORES[cleared]! * (this.level + 1);
    this.lines += cleared;
    this.clearingRows = [];
    this.spawnNext();
  }

  private createPiece(kind: number): ActivePiece {
    const topRow = Math.min(...pieceCells(kind, 0).map(([, cy]) => cy));
    this.fallTimer = 0;
    this.lockTimer = 0;
    return { kind, rotation: 0, x: Math.floor((WELL_WIDTH - pieceSize(kind)) / 2), y: -topRow };
  }

  /** Все семь фигур в случайном порядке, затем следующий такой же набор. */
  private takeFromBag(): number {
    if (this.bag.length === 0) {
      this.bag = Array.from({ length: PIECE_COUNT }, (_, i) => i);
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = this.random.int(0, i);
        [this.bag[i], this.bag[j]] = [this.bag[j]!, this.bag[i]!];
      }
    }
    return this.bag.pop()!;
  }
}
