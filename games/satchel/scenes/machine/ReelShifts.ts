import {
  blink,
  Button,
  clamp,
  drawCorners,
  Tween,
  wrap,
  type CornersStyle,
  type FrameBuffer,
  type Input,
  type Sprite,
} from 'age';
import type { Run } from '../../rules/Run.ts';
import { REEL_COUNT, ROW_COUNT, type Cell } from '../../rules/SlotMachine.ts';
import type { SymbolId } from '../../entities/symbols/symbols.ts';
import { COINS_GAIN, CURSOR } from '../../palette.ts';
import { CELL_WIDTH, FIELD_HEIGHT, FIELD_Y, reelX } from '../../ui/layout.ts';
import { drawCells } from './ReelSpin.ts';

const SLIDE_TICKS = 6;
const CURSOR_STYLE: CornersStyle = { color: CURSOR, length: 7, thickness: 2 };
const CURSOR_PULSE_TICKS = 24;
/** Отсюда до любого барабана не больше двух нажатий. */
const MIDDLE_REEL = Math.floor(REEL_COUNT / 2);
const MARK_HEIGHT = 2;
const MARK_GAP = 4;

/**
 * Перестановка остановившихся барабанов перед подсчётом: курсор на барабане, ↑/↓ проворачивают
 * его на клетку, символы плавно съезжают по кругу внутри поля.
 */
export class ReelShifts {
  private selected = MIDDLE_REEL;
  /** Остаток проворота каждого барабана в клетках: от ±1 к 0. */
  private readonly slides: (Tween | null)[] = Array<Tween | null>(REEL_COUNT).fill(null);

  /** Едет ли ещё какой-то барабан после проворота. */
  get isSliding(): boolean {
    return this.slides.some((slide) => slide !== null && !slide.isDone);
  }

  /** Новый пуск: курсор снова на среднем барабане. */
  resetCursor(): void {
    this.selected = MIDDLE_REEL;
  }

  /** Ввод игрока; true — какой-то барабан провёрнут. */
  update(input: Input, run: Run): boolean {
    const move = Number(input.isRepeated(Button.Right)) - Number(input.isRepeated(Button.Left));
    this.selected = clamp(this.selected + move, 0, REEL_COUNT - 1);
    for (const slide of this.slides) slide?.update();

    const step = Number(input.isRepeated(Button.Down)) - Number(input.isRepeated(Button.Up));
    if (step === 0 || !run.canShift(this.selected)) return false;
    run.stage!.machine.shift(this.selected, step === 1 ? 1 : -1);
    const left = this.slides[this.selected]?.value ?? 0;
    this.slides[this.selected] = new Tween(clamp(left + step, -1, 1), 0, SLIDE_TICKS);
    return true;
  }

  /**
   * Клетки барабана с поправкой на проворот. Лента — поле с клеткой сверху и снизу от соседних
   * краёв: при съезде по кругу из-за края выезжает символ с другого конца.
   */
  drawReel(
    screen: FrameBuffer,
    reel: number,
    cells: readonly Cell[],
    spriteOf: (symbol: SymbolId, row: number) => Sprite,
  ): void {
    const tape = [cells[ROW_COUNT - 1]!, ...cells, cells[0]!];
    const top = 1 + (this.slides[reel]?.value ?? 0);
    drawCells(screen, reelX(reel), tape, top, (symbol, row) => spriteOf(symbol, wrap(row - 1, ROW_COUNT)));
  }

  /** Курсор на выбранном барабане и метки под провёрнутыми; рисуется поверх корпуса. */
  drawCursor(screen: FrameBuffer, run: Run, tick: number): void {
    const machine = run.stage!.machine;
    for (let reel = 0; reel < REEL_COUNT; reel++) {
      if (machine.isShifted(reel)) {
        screen.fillRect(reelX(reel), FIELD_Y + FIELD_HEIGHT + MARK_GAP, CELL_WIDTH, MARK_HEIGHT, COINS_GAIN);
      }
    }
    const offset = blink(tick, CURSOR_PULSE_TICKS) ? 0 : 1;
    const x = reelX(this.selected) - offset;
    drawCorners(screen, x, FIELD_Y - offset, CELL_WIDTH + offset * 2, FIELD_HEIGHT + offset * 2, CURSOR_STYLE);
  }
}
