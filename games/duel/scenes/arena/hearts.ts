import { GridLayout, type FrameBuffer } from 'age';
import type { Resources } from '../../resources.ts';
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
  const { full, empty, draining } = resources.hearts;
  const drained = Math.round(view.drain * full.height);
  const grid = new GridLayout({
    count: max,
    cellWidth: full.width,
    cellHeight: full.height,
    columns: HEARTS_PER_ROW,
    gap: HEART_GAP,
    align: 'center',
  });
  const left = cx - Math.floor(grid.width / 2);

  for (let i = 0; i < max; i++) {
    const x = left + grid.x(i);
    const y = top + grid.y(i);
    if (i < view.full) {
      screen.drawSprite(full, x, y);
    } else {
      screen.drawSprite(empty, x, y);
      if (i < view.draining && drained < full.height) screen.drawSprite(draining[drained]!, x, y + drained);
    }
  }
}
