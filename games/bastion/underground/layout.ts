import type { Point } from 'age';
import { DOME_CENTER, GROUND_Y, PLINTH_BOTTOM } from '../defense/dome.ts';

export const TILE_SIZE = 16;
/**
 * Вместе с каймой — почти во всю ширину экрана; число нечётное, чтобы средний
 * столбец был ровно под лестницей. По глубине — несколько экранов, за игроком следует камера.
 */
export const MINE_COLUMNS = 17;
export const MINE_ROWS = 40;

/** Толщина непробиваемой каймы по бокам и под сеткой, в кубах. */
export const BEDROCK_SIZE = 1;

/** Левый верхний угол сетки кубов, в координатах мира. */
export const MINE_LEFT = DOME_CENTER.x - (MINE_COLUMNS * TILE_SIZE) / 2;
// Над сеткой — слой грунта толщиной в клетку, её высоту занимает шахта с лестницей.
export const MINE_TOP = GROUND_Y + TILE_SIZE;

/** Место под куполом, где земли нет с самого начала. */
export const CLEARING = { firstColumn: 5, lastColumn: 11, row: 0 };

/** Сторона квадрата, который занимает артефакт, в кубах. */
export const ARTIFACT_SIZE = 3;

/** Шахта с лестницей от цоколя купола к месту под ним. */
export const SHAFT = { left: DOME_CENTER.x - 8, right: DOME_CENTER.x + 8, top: PLINTH_BOTTOM, bottom: MINE_TOP };

/** Вход на базу: середина места под шахтой, в координатах сетки кубов. */
export const ENTRY: Point = {
  x: (SHAFT.left + SHAFT.right) / 2 - MINE_LEFT,
  y: (CLEARING.row + 0.5) * TILE_SIZE,
};
