import { SCREEN_HEIGHT, SCREEN_WIDTH } from 'age';
import { BOARD_SIZE, colOf, rowOf } from '../dungeon/board.ts';

/**
 * Размеры спрайтов, по которым строится экран. Картинки в assets/sprites (art/generate.mjs)
 * нарисованы под них, resources.ts нарезает листы по ним же.
 */
export const TILE_WIDTH = 44;
export const TILE_HEIGHT = 50;
export const DOOR_WIDTH = 24;
export const DOOR_HEIGHT = 32;
export const ALTAR_WIDTH = 68;
export const ALTAR_HEIGHT = 104;

export const SIDEBAR_WIDTH = 64;
export const RIGHT_SIDEBAR_X = SCREEN_WIDTH - SIDEBAR_WIDTH;

const COLUMN_GAP = 2;
/** Между рядами шире, чем между клетками: ряд — единица выбора, и рамка курсора встаёт в зазор. */
const ROW_GAP = 8;

export const BOARD_WIDTH = BOARD_SIZE * TILE_WIDTH + (BOARD_SIZE - 1) * COLUMN_GAP;
const BOARD_HEIGHT = BOARD_SIZE * TILE_HEIGHT + (BOARD_SIZE - 1) * ROW_GAP;
export const BOARD_X = SIDEBAR_WIDTH + Math.floor((RIGHT_SIDEBAR_X - SIDEBAR_WIDTH - BOARD_WIDTH) / 2);
const BOARD_Y = Math.floor((SCREEN_HEIGHT - BOARD_HEIGHT) / 2);

export function rowY(row: number): number {
  return BOARD_Y + row * (TILE_HEIGHT + ROW_GAP);
}

export function cellX(index: number): number {
  return BOARD_X + colOf(index) * (TILE_WIDTH + COLUMN_GAP);
}

export function cellY(index: number): number {
  return rowY(rowOf(index));
}
