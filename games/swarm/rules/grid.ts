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

const SIDE_STEPS: readonly Cell[] = [
  { column: 0, row: -1 },
  { column: 0, row: 1 },
  { column: -1, row: 0 },
  { column: 1, row: 0 },
];

/**
 * Клетки, до которых можно дойти за `range` шагов по сторонам (без диагоналей), кроме своей.
 * Через занятые клетки (`isBlocked`) путь не идёт, и сами они не входят. Обход в ширину: каждая
 * клетка находится за наименьшее число шагов.
 */
export function cellsInRange(from: Cell, range: number, isBlocked: (cell: Cell) => boolean): Cell[] {
  const cells: Cell[] = [];
  const seen = new Set([cellKey(from)]);
  let frontier = [from];
  for (let step = 1; step <= range; step++) {
    const next: Cell[] = [];
    for (const cell of frontier) {
      for (const side of SIDE_STEPS) {
        const neighbour = { column: cell.column + side.column, row: cell.row + side.row };
        const key = cellKey(neighbour);
        if (seen.has(key) || !isInside(neighbour) || isBlocked(neighbour)) continue;
        seen.add(key);
        next.push(neighbour);
      }
    }
    cells.push(...next);
    frontier = next;
  }
  return cells;
}

function cellKey({ column, row }: Cell): number {
  return row * COLUMNS + column;
}

/** Клетки по четырём диагоналям, кроме своей: каждая — до края поля или до первой занятой клетки (её не включая). */
export function diagonalCells(from: Cell, isBlocked: (cell: Cell) => boolean): Cell[] {
  const cells: Cell[] = [];
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    for (let step = 1; ; step++) {
      const cell = { column: from.column + dx * step, row: from.row + dy * step };
      if (!isInside(cell) || isBlocked(cell)) break;
      cells.push(cell);
    }
  }
  return cells;
}
