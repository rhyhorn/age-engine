import { blink, type FrameBuffer } from 'age';
import type { Victim } from '../../rules/SlotMachine.ts';
import type { Resources } from '../../resources.ts';
import { CELL_HEIGHT, FIELD_Y, reelX } from '../../ui/layout.ts';

const PULSE_TICKS = 18;

/** Метки у символов, которых при подсчёте уберут или превратят соседи: капля — утонет, череп — погибнет. Пока барабаны можно повернуть, жертву ещё можно спасти. */
export function drawVictimMarks(
  screen: FrameBuffer,
  victims: readonly Victim[],
  marks: Resources['victimMarks'],
  tick: number,
): void {
  const offset = blink(tick, PULSE_TICKS) ? 0 : 1;
  for (const { reel, row, into } of victims) {
    const mark = into === 'drowned' ? marks.drop : marks.skull;
    screen.drawSprite(mark, reelX(reel) + 2, FIELD_Y + row * CELL_HEIGHT + 3 + offset);
  }
}
