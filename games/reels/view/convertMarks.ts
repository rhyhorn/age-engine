import { blink, type FrameBuffer } from 'age';
import type { PlacedSymbol } from '../machine/SlotMachine.ts';
import type { Resources } from '../resources.ts';
import { CELL_HEIGHT, FIELD_Y, reelX } from './layout.ts';

const PULSE_TICKS = 18;

/** Метки у живых, которых подсчёт превратит: пока барабаны можно повернуть, жертву ещё можно спасти. */
export function drawConvertMarks(
  screen: FrameBuffer,
  converting: readonly PlacedSymbol[],
  marks: Resources['convertMarks'],
  tick: number,
): void {
  const offset = blink(tick, PULSE_TICKS) ? 0 : 1;
  for (const { reel, row, symbol } of converting) {
    const mark = marks[symbol];
    if (mark) screen.drawSprite(mark, reelX(reel) + 2, FIELD_Y + row * CELL_HEIGHT + 3 + offset);
  }
}
