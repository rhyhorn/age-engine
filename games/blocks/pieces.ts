export type Cell = readonly [x: number, y: number];

interface PieceShape {
  /** Сторона квадрата, внутри которого фигура вращается. */
  readonly size: number;
  readonly cells: readonly Cell[];
}

// Семь фигур из четырёх клеток. Порядок совпадает с PIECE_COLORS в palette.ts.
const SHAPES: readonly PieceShape[] = [
  { size: 4, cells: [[0, 1], [1, 1], [2, 1], [3, 1]] }, // I
  { size: 2, cells: [[0, 0], [1, 0], [0, 1], [1, 1]] }, // O
  { size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1]] }, // T
  { size: 3, cells: [[1, 0], [2, 0], [0, 1], [1, 1]] }, // S
  { size: 3, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] }, // Z
  { size: 3, cells: [[0, 0], [0, 1], [1, 1], [2, 1]] }, // J
  { size: 3, cells: [[2, 0], [0, 1], [1, 1], [2, 1]] }, // L
];

export const PIECE_COUNT = SHAPES.length;

function rotateClockwise(cells: readonly Cell[], size: number): Cell[] {
  return cells.map(([x, y]) => [size - 1 - y, x] as const);
}

/** ROTATIONS[kind][rotation] — клетки фигуры в её квадрате, все четыре поворота заранее. */
const ROTATIONS: readonly (readonly (readonly Cell[])[])[] = SHAPES.map((shape) => {
  const rotations = [shape.cells];
  for (let i = 1; i < 4; i++) rotations.push(rotateClockwise(rotations[i - 1]!, shape.size));
  return rotations;
});

export function pieceSize(kind: number): number {
  return SHAPES[kind]!.size;
}

export function pieceCells(kind: number, rotation: number): readonly Cell[] {
  return ROTATIONS[kind]![rotation]!;
}
