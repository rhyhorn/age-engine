import { SCREEN_WIDTH } from 'age';

const CELL_GAP = 4;
export const FLOOR_Y = 150;
// Высота плиты клетки (tile.png).
export const TILE_HEIGHT = 16;
// Ступни чуть утоплены в плиту, чтобы бойцы не висели над её светлой кромкой.
export const FEET_Y = FLOOR_Y + 2;
// Сердечки под плитой клетки с отступом.
export const HEARTS_TOP = FLOOR_Y + TILE_HEIGHT + 2;

/** Где на экране клетки линии: плиты по центру экрана с зазором между ними. */
export class ArenaLayout {
  readonly cellWidth: number;
  private readonly laneX: number;

  constructor(cellCount: number, cellWidth: number) {
    this.cellWidth = cellWidth;
    const laneWidth = cellCount * cellWidth + (cellCount - 1) * CELL_GAP;
    this.laneX = Math.floor((SCREEN_WIDTH - laneWidth) / 2);
  }

  cellLeft(cell: number): number {
    return this.laneX + cell * (this.cellWidth + CELL_GAP);
  }

  cellCenterX(cell: number): number {
    return this.cellLeft(cell) + Math.floor(this.cellWidth / 2);
  }
}
