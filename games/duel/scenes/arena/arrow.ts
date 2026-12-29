import type { FrameBuffer } from 'age';
import { ARROW_FLETCH, ARROW_HEAD, ARROW_SHAFT } from '../../palette.ts';
import type { ArrowView } from './EventPlayer.ts';
import { FEET_Y } from './layout.ts';

const SHAFT_LENGTH = 12;
// Стрела летит на высоте груди бойца.
const ARROW_Y = FEET_Y - 18;

/** Стрела в полёте: x — наконечник, оперение тянется за ним против направления полёта. */
export function drawArrow(screen: FrameBuffer, arrow: ArrowView): void {
  const tipX = Math.round(arrow.x);
  const back = -arrow.facing;

  for (let i = 1; i < SHAFT_LENGTH; i++) screen.setPixel(tipX + back * i, ARROW_Y, ARROW_SHAFT);

  screen.setPixel(tipX, ARROW_Y, ARROW_HEAD);
  screen.setPixel(tipX + back, ARROW_Y - 1, ARROW_HEAD);
  screen.setPixel(tipX + back, ARROW_Y + 1, ARROW_HEAD);

  for (let i = SHAFT_LENGTH - 3; i < SHAFT_LENGTH; i++) {
    screen.setPixel(tipX + back * (i + 1), ARROW_Y - 1, ARROW_FLETCH);
    screen.setPixel(tipX + back * (i + 1), ARROW_Y + 1, ARROW_FLETCH);
  }
}
