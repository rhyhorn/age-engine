import { SCREEN_HEIGHT, SCREEN_WIDTH, type Point } from 'age';
import { cellQ, cellR, type Cell } from '../rules/hex.ts';

export const HEX_WIDTH = 20;
export const HEX_HEIGHT = 22;
/** Плитка выше клетки на видимый нижний торец. */
export const TILE_HEIGHT = 25;
/** Шаг рядов меньше высоты клетки: острия соседних рядов заходят друг за друга. */
export const ROW_PITCH = 17;
/** На сколько поднята каждая следующая фишка в стопке. */
export const STACK_LIFT = 4;

export const TOP_BAR_HEIGHT = 13;
export const BOTTOM_BAR_HEIGHT = 26;
export const TRAY_WIDTH = 28;
export const TRAY_HEIGHT = SCREEN_HEIGHT - TOP_BAR_HEIGHT - BOTTOM_BAR_HEIGHT;

/** Часть экрана, где видно поле: между запасами и полосами. */
export const VIEW = {
  left: TRAY_WIDTH,
  right: SCREEN_WIDTH - TRAY_WIDTH,
  top: TOP_BAR_HEIGHT,
  bottom: SCREEN_HEIGHT - BOTTOM_BAR_HEIGHT,
} as const;

/** Центр клетки в координатах мира (px). */
export function cellCenter(cell: Cell): Point {
  const q = cellQ(cell);
  const r = cellR(cell);
  return { x: q * HEX_WIDTH + r * (HEX_WIDTH / 2), y: r * ROW_PITCH };
}
