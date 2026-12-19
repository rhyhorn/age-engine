// Сетка шестиугольников «остриём вверх» в осевых координатах (q, r).
// Клетка — одно число: так её можно класть в Map и Set, а шаг к соседу —
// это сложение.
export type Cell = number;

const STRIDE = 1024;
const OFFSET = 512;

export function cellAt(q: number, r: number): Cell {
  return (q + OFFSET) * STRIDE + (r + OFFSET);
}

export function cellQ(cell: Cell): number {
  return Math.floor(cell / STRIDE) - OFFSET;
}

export function cellR(cell: Cell): number {
  return (cell % STRIDE) - OFFSET;
}

export const ORIGIN: Cell = cellAt(0, 0);

/** Номер направления, 0–5. Соседние номера — соседние стороны шестиугольника. */
export type Direction = number;

export const EAST: Direction = 0;
export const NORTH_EAST: Direction = 1;
export const NORTH_WEST: Direction = 2;
export const WEST: Direction = 3;
export const SOUTH_WEST: Direction = 4;
export const SOUTH_EAST: Direction = 5;

export const DIRECTIONS: readonly Direction[] = [EAST, NORTH_EAST, NORTH_WEST, WEST, SOUTH_WEST, SOUTH_EAST];

const STEPS: readonly number[] = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
].map(([q, r]) => q! * STRIDE + r!);

export function neighbor(cell: Cell, direction: Direction): Cell {
  return cell + STEPS[direction]!;
}

/** Две клетки, которые граничат и с `cell`, и с её соседом в направлении `direction`. */
export function sideCells(cell: Cell, direction: Direction): readonly [Cell, Cell] {
  return [neighbor(cell, (direction + 1) % 6), neighbor(cell, (direction + 5) % 6)];
}

export function hexDistance(a: Cell, b: Cell): number {
  const dq = cellQ(a) - cellQ(b);
  const dr = cellR(a) - cellR(b);
  return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
}
