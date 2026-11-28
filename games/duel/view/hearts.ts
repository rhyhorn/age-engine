import { Sprite, type FrameBuffer } from 'age';
import type { Resources } from '../resources.ts';
import type { HeartsView } from './EventPlayer.ts';

const HEARTS_PER_ROW = 5;
const HEART_GAP = 1;

/**
 * Сердечки здоровья рядами по 5, каждый ряд по центру cx, начиная с top.
 * Теряемое сердечко «вытекает»: полная часть уменьшается сверху вниз.
 */
export function drawHearts(
  screen: FrameBuffer,
  resources: Resources,
  max: number,
  view: HeartsView,
  cx: number,
  top: number,
): void {
  const { full, empty } = resources.hearts;
  const drained = Math.round(view.drain * full.height);

  for (let i = 0; i < max; i++) {
    const column = i % HEARTS_PER_ROW;
    const row = Math.floor(i / HEARTS_PER_ROW);
    const inRow = Math.min(HEARTS_PER_ROW, max - row * HEARTS_PER_ROW);
    const rowWidth = inRow * full.width + (inRow - 1) * HEART_GAP;
    const x = cx - Math.floor(rowWidth / 2) + column * (full.width + HEART_GAP);
    const y = top + row * (full.height + HEART_GAP);
    if (i < view.full) {
      screen.drawSprite(full, x, y);
    } else {
      screen.drawSprite(empty, x, y);
      if (i < view.draining && drained < full.height) {
        const rest = new Sprite(full.image, {
          x: full.x,
          y: full.y + drained,
          width: full.width,
          height: full.height - drained,
        });
        screen.drawSprite(rest, x, y + drained);
      }
    }
  }
}
