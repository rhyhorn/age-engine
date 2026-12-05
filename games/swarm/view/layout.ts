import { SCREEN_HEIGHT, SCREEN_WIDTH } from 'age';
import { COLUMNS, ROWS } from '../battle/field.ts';

export const CELL_SIZE = 20;
const CELL_GAP = 1;
const CELL_STEP = CELL_SIZE + CELL_GAP;

const MARGIN = 2;

export const FIELD_WIDTH = COLUMNS * CELL_STEP - CELL_GAP;
export const FIELD_HEIGHT = ROWS * CELL_STEP - CELL_GAP;
export const FIELD_X = Math.floor((SCREEN_WIDTH - FIELD_WIDTH) / 2);
export const FIELD_Y = MARGIN;

export function cellX(column: number): number {
  return FIELD_X + column * CELL_STEP;
}

export function cellY(row: number): number {
  return FIELD_Y + row * CELL_STEP;
}

/** Полоса руки под полем — до низа экрана. */
export const HAND_Y = FIELD_Y + FIELD_HEIGHT + MARGIN + 1;
export const HAND_HEIGHT = SCREEN_HEIGHT - HAND_Y - MARGIN;
export const HAND_X = MARGIN;
export const HAND_WIDTH = SCREEN_WIDTH - MARGIN * 2;

export const CARD_WIDTH = 30;
export const CARD_HEIGHT = 38;
export const CARD_GAP = 4;
/** На сколько поднимается выбранная карта. */
export const CARD_LIFT = 2;

/** Счётчики в левом верхнем углу (`view/meter.ts`): розыгрыши хода, под ними страх. */
export const METER_X = HAND_X + 3;
/** На всю ширину левой колонки: до рамки поля с тем же отступом. */
export const METER_WIDTH = FIELD_X - 1 - 3 - METER_X;
export const MOVES_Y = FIELD_Y + 2;
export const FEAR_Y = MOVES_Y + 20;

/** Блок описания — справа от поля, сверху до стопки сброса. */
export const INFO_X = FIELD_X + FIELD_WIDTH + 3;
export const INFO_Y = FIELD_Y;
export const INFO_WIDTH = SCREEN_WIDTH - MARGIN - INFO_X;
/** Стопки колоды и сброса стоят над полосой руки: карта 20 px, сдвиг нижних 2 px и отступ. */
export const PILE_Y = HAND_Y - 24;
export const INFO_HEIGHT = PILE_Y - 4 - INFO_Y;

/**
 * Конец хода — в одном ряду со стопкой сброса, по левому краю блока описания, по центру
 * высоты стопки. Ширина: иконка 11, зазор 3, подпись END 17.
 */
export const END_TURN_WIDTH = 31;
export const END_TURN_X = INFO_X;
export const END_TURN_Y = PILE_Y + 4;
