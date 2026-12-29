import { SCREEN_HEIGHT, SCREEN_WIDTH } from 'age';

export const TILE_SIZE = 16;

export const GRID_COLUMNS = SCREEN_WIDTH / TILE_SIZE;
export const GRID_ROWS = SCREEN_HEIGHT / TILE_SIZE;

export const HUD_ROWS = 1;
export const FIELD_COLUMNS = GRID_COLUMNS;
export const FIELD_ROWS = GRID_ROWS - HUD_ROWS;
export const HUD_TOP = FIELD_ROWS * TILE_SIZE;

export interface Direction {
  readonly dx: number;
  readonly dy: number;
}
