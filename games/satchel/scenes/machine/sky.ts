import { blink, type FrameBuffer, type Point } from 'age';
import { REEL_COUNT } from '../../rules/SlotMachine.ts';
import { REEL_SKY, REEL_STAR, REEL_STAR_DIM } from '../../palette.ts';
import { CELL_HEIGHT, CELL_WIDTH, FIELD_Y, reelX } from '../../ui/layout.ts';

/** Звёзды по барабанам, от угла верхней клетки. Стоят у краёв: в середине их закрыл бы символ. */
const STARS: readonly (readonly Point[])[] = [
  [{ x: 4, y: 6 }, { x: 39, y: 13 }, { x: 5, y: 29 }],
  [{ x: 7, y: 4 }, { x: 3, y: 20 }, { x: 40, y: 31 }],
  [{ x: 38, y: 5 }, { x: 4, y: 12 }, { x: 40, y: 27 }],
  [{ x: 3, y: 5 }, { x: 40, y: 18 }, { x: 6, y: 32 }],
  [{ x: 40, y: 7 }, { x: 4, y: 16 }, { x: 37, y: 33 }],
];
const TWINKLE_TICKS = 50;
/** Мерцают вразнобой. */
const TWINKLE_PHASE = 37;

/** Нижний край неба тает: полосы под ним — из всё более коротких штрихов (полупрозрачности в движке нет). */
const DASH_STEP = 8;
const FADE = [
  { offset: 1, dash: 6 },
  { offset: 3, dash: 3 },
];

/** Небо в верхнем ряду, где платит призрак; рисуется под символами. */
export function drawSky(screen: FrameBuffer, tick: number): void {
  const bottom = FIELD_Y + CELL_HEIGHT - 4;
  for (let reel = 0; reel < REEL_COUNT; reel++) {
    const left = reelX(reel);
    screen.fillRect(left, FIELD_Y, CELL_WIDTH, bottom - FIELD_Y, REEL_SKY);
    for (const { offset, dash } of FADE) {
      for (let x = 0; x < CELL_WIDTH; x += DASH_STEP) {
        screen.fillRect(left + x, bottom + offset, Math.min(dash, CELL_WIDTH - x), 1, REEL_SKY);
      }
    }
    STARS[reel]!.forEach(({ x, y }, index) => {
      const isBright = blink(tick + (reel * 3 + index) * TWINKLE_PHASE, TWINKLE_TICKS);
      screen.setPixel(left + x, FIELD_Y + y, isBright ? REEL_STAR : REEL_STAR_DIM);
    });
  }
}
