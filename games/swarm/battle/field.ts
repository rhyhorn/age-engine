/** Поле боя: враги спускаются сверху, корабль игрока внизу. */
export const COLUMNS = 7;
export const ROWS = 9;
/** Сколько нижних рядов — опасная зона. */
export const DANGER_ROWS = 3;

export interface Cell {
  readonly column: number;
  readonly row: number;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.column === b.column && a.row === b.row;
}

export function isInside(cell: Cell): boolean {
  return cell.column >= 0 && cell.column < COLUMNS && cell.row >= 0 && cell.row < ROWS;
}

/** Клетки, до которых можно дойти за `range` шагов по сторонам (без диагоналей), кроме своей. */
export function cellsInRange(from: Cell, range: number): Cell[] {
  const cells: Cell[] = [];
  for (let row = from.row - range; row <= from.row + range; row++) {
    for (let column = from.column - range; column <= from.column + range; column++) {
      const cell = { column, row };
      const distance = Math.abs(column - from.column) + Math.abs(row - from.row);
      if (distance === 0 || distance > range || !isInside(cell)) continue;
      cells.push(cell);
    }
  }
  return cells;
}
