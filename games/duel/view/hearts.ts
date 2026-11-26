import type { FrameBuffer } from 'age';
import type { Health } from '../battle/health.ts';
import type { Resources } from '../resources.ts';

const HEARTS_PER_ROW = 5;
const HEART_GAP = 1;

/** Сердечки здоровья рядами по 5, каждый ряд по центру cx, начиная с top. */
export function drawHearts(screen: FrameBuffer, resources: Resources, health: Health, cx: number, top: number): void {
  const { full, empty } = resources.hearts;

  for (let i = 0; i < health.max; i++) {
    const column = i % HEARTS_PER_ROW;
    const row = Math.floor(i / HEARTS_PER_ROW);
    const inRow = Math.min(HEARTS_PER_ROW, health.max - row * HEARTS_PER_ROW);
    const rowWidth = inRow * full.width + (inRow - 1) * HEART_GAP;
    const x = cx - Math.floor(rowWidth / 2) + column * (full.width + HEART_GAP);
    const y = top + row * (full.height + HEART_GAP);
    screen.drawSprite(i < health.current ? full : empty, x, y);
  }
}
