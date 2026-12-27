import { SCREEN_WIDTH, type Point } from 'age';
import { REEL_COUNT, ROW_COUNT } from '../machine/SlotMachine.ts';

export const CELL_WIDTH = 44;
export const CELL_HEIGHT = 40;
export const REEL_GAP = 4;

export const FIELD_WIDTH = REEL_COUNT * CELL_WIDTH + (REEL_COUNT - 1) * REEL_GAP;
export const FIELD_HEIGHT = ROW_COUNT * CELL_HEIGHT;
export const FIELD_X = (SCREEN_WIDTH - FIELD_WIDTH) / 2;
export const FIELD_Y = 30;

export const BUTTON_WIDTH = 96;
export const BUTTON_HEIGHT = 24;
export const BUTTON_X = (SCREEN_WIDTH - BUTTON_WIDTH) / 2;
export const BUTTON_Y = 203;

/** Верх текста в верхней строке. Подсказки со значком кнопки начинаются выше (`HINT_Y`): значок выше букв. */
export const HEADER_TEXT_Y = 11;

/** Счётчик монет: левый верхний угол значка и числа. */
export const COIN_ICON: Point = { x: FIELD_X, y: 9 };
export const COIN_TEXT: Point = { x: FIELD_X + 15, y: HEADER_TEXT_Y };

/** Счётчик пусков: между прогнозом выплаты (до трёх цифр) и подсказкой про инвентарь. */
export const SPINS_TEXT: Point = { x: 166, y: HEADER_TEXT_Y };

/** Подсказка про инвентарь: правый край и верх, напротив счётчика монет. */
export const HINT_RIGHT = FIELD_X + FIELD_WIDTH;
export const HINT_Y = 9;

/** Подсказка про меню — справа от кнопки. */
export const MENU_HINT_Y = BUTTON_Y + 7;

/** Куда летит выбранный символ — к мешочку в подсказке. */
export const INVENTORY_TARGET: Point = { x: HINT_RIGHT - 7, y: HINT_Y + 5 };

export function reelX(reel: number): number {
  return FIELD_X + reel * (CELL_WIDTH + REEL_GAP);
}

export function cellCenter(reel: number, row: number): Point {
  return { x: reelX(reel) + CELL_WIDTH / 2, y: FIELD_Y + (row + 0.5) * CELL_HEIGHT };
}
