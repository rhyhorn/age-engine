import { blink, easeInOutQuad, Tween, type FrameBuffer, type Sprite } from 'age';
import type { Field, SinkingSymbol } from '../../rules/SlotMachine.ts';
import type { SymbolId } from '../../entities/symbols/definition.ts';
import { GHOST, OUTLINE } from '../../palette.ts';
import { cellCenter, CELL_HEIGHT, CELL_WIDTH, FIELD_Y, reelX } from '../../ui/layout.ts';
import { drawEmptyMark } from './ReelSpin.ts';

/** Сначала вспыхивают утопленник и водоворот, и только потом столбец приходит в движение. */
const DELAY_TICKS = 18;
const TICKS_PER_ROW = 14;
const ARROW_PULSE_TICKS = 18;
/** Половина ширины стрелки по рядам пикселей, сверху вниз. */
const ARROW_HALF_WIDTHS = [1, 1, 1, 4, 3, 2, 1, 0];

/** Погружение перед подсчётом: тонущие символы едут на дно барабана, остальные всплывают на их место. */
export class Sinking {
  private readonly field: Field;
  /** Из какого ряда символ пришёл на каждое место; по барабанам. */
  private readonly rows: readonly (readonly number[])[];
  private readonly progress: Tween;
  private delay = DELAY_TICKS;

  constructor(field: Field, rows: readonly (readonly number[])[], sinking: readonly SinkingSymbol[]) {
    this.field = field;
    this.rows = rows;
    const depth = Math.max(...sinking.map(({ row, to }) => to - row));
    this.progress = new Tween(0, 1, depth * TICKS_PER_ROW, easeInOutQuad);
  }

  get isDone(): boolean {
    return this.progress.isDone;
  }

  update(): void {
    if (this.delay > 0) this.delay--;
    else this.progress.update();
  }

  drawReel(screen: FrameBuffer, reel: number, spriteOf: (symbol: SymbolId, row: number) => Sprite): void {
    const { value } = this.progress;
    // Тонущие стоят внизу, поэтому рисуются последними — поверх тех, мимо кого проходят.
    this.rows[reel]!.forEach((from, to) => {
      const symbol = this.field[reel]![from];
      const { x, y } = cellCenter(reel, from + (to - from) * value);
      if (symbol) screen.drawSpriteCentered(spriteOf(symbol, to), x, y);
      else drawEmptyMark(screen, x, Math.round(y));
    });
  }
}

/** Стрелки вниз у символов, которые утонут, если посчитать поле сейчас. */
export function drawSinkingArrows(screen: FrameBuffer, sinking: readonly SinkingSymbol[], tick: number): void {
  const offset = blink(tick, ARROW_PULSE_TICKS) ? 0 : 1;
  for (const { reel, row } of sinking) {
    const x = reelX(reel) + CELL_WIDTH - 7;
    const y = FIELD_Y + row * CELL_HEIGHT + 4 + offset;
    drawArrow(screen, x, y, 1);
    drawArrow(screen, x, y, 0);
  }
}

function drawArrow(screen: FrameBuffer, x: number, top: number, border: 0 | 1): void {
  ARROW_HALF_WIDTHS.forEach((half, index) => {
    const width = half * 2 + 1 + border * 2;
    screen.fillRect(x - half - border, top + index - border, width, 1 + border * 2, border ? OUTLINE : GHOST);
  });
}
