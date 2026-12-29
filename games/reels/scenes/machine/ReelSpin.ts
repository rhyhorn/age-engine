import { Tween, type FrameBuffer, type Sprite } from 'age';
import { cellAt, ROW_COUNT, type Cell, type ReelStop } from '../../rules/SlotMachine.ts';
import type { SymbolId } from '../../entities/symbols/definition.ts';
import { EMPTY_MARK } from '../../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_Y } from '../../ui/layout.ts';

const FIRST_REEL_ROWS = 16;
const EXTRA_ROWS_PER_REEL = 5;
const TICKS_PER_ROW = 4;

// Доли времени на разгон и торможение; между ними скорость постоянна.
const SPEED_UP = 0.1;
const SLOW_DOWN = 0.4;

function spinEasing(t: number): number {
  const topSpeed = 1 / (1 - SPEED_UP / 2 - SLOW_DOWN / 2);
  if (t < SPEED_UP) return (topSpeed * t * t) / (2 * SPEED_UP);
  if (t <= 1 - SLOW_DOWN) return topSpeed * (t - SPEED_UP / 2);
  return 1 - (topSpeed * (1 - t) * (1 - t)) / (2 * SLOW_DOWN);
}

/**
 * Прокрутка одного барабана вниз. Лента сверху вниз: клетки, на которых барабан остановится,
 * дальше та же полоса по кругу, а в самом низу — клетки, видимые до пуска.
 */
export class ReelSpin {
  private readonly tape: readonly Cell[];
  /** Какая строка ленты сейчас в верхнем ряду поля. */
  private readonly topRow: Tween;
  private passedRow = false;

  /** `from` — клетки, видимые до пуска (с учётом проворотов), `to` — где барабан встанет. */
  constructor(reel: number, from: readonly Cell[], to: ReelStop) {
    const rows = FIRST_REEL_ROWS + reel * EXTRA_ROWS_PER_REEL;
    this.tape = [...Array.from({ length: rows }, (_, row) => cellAt(to, row)), ...from];
    this.topRow = new Tween(rows, 0, rows * TICKS_PER_ROW, spinEasing);
  }

  get isDone(): boolean {
    return this.topRow.isDone;
  }

  /** Проехал ли барабан границу ряда на последнем тике. */
  get hasPassedRow(): boolean {
    return this.passedRow;
  }

  update(): void {
    const before = Math.floor(this.topRow.value);
    this.topRow.update();
    this.passedRow = Math.floor(this.topRow.value) < before;
  }

  draw(screen: FrameBuffer, x: number, symbols: Readonly<Record<SymbolId, Sprite>>): void {
    drawCells(screen, x, this.tape, this.topRow.value, (symbol) => symbols[symbol]);
  }
}

/**
 * Клетки барабана, начиная со строки `topRow` (может быть дробной). Крайние клетки выступают
 * за поле — их закрывает корпус, который рисуется после барабанов. `spriteOf` — чем рисовать
 * символ в строке `row`.
 */
export function drawCells(
  screen: FrameBuffer,
  x: number,
  cells: readonly Cell[],
  topRow: number,
  spriteOf: (symbol: SymbolId, row: number) => Sprite,
): void {
  const first = Math.floor(topRow);
  const last = Math.min(first + ROW_COUNT, cells.length - 1);
  for (let row = first; row <= last; row++) {
    const centerX = x + CELL_WIDTH / 2;
    const centerY = FIELD_Y + Math.round((row - topRow + 0.5) * CELL_HEIGHT);
    const cell = cells[row];
    if (cell) screen.drawSpriteCentered(spriteOf(cell, row), centerX, centerY);
    else drawEmptyMark(screen, centerX, centerY);
  }
}

export function drawEmptyMark(screen: FrameBuffer, centerX: number, centerY: number): void {
  screen.fillRect(centerX - 3, centerY - 1, 6, 2, EMPTY_MARK);
}
