import type { Point } from './Point.ts';

export function distance(from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Единичный вектор от `from` к `to`; если точки совпадают — (0, 0). */
export function directionTo(from: Point, to: Point): Point {
  const length = distance(from, to);
  if (length === 0) return { x: 0, y: 0 };
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}
