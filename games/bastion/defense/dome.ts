import type { Point } from 'age';

/** Центр полукруга купола; он же — уровень земли. */
export const DOME_CENTER: Point = { x: 160, y: 200 };
export const DOME_RADIUS = 60;

/**
 * Единичный вектор от центра купола наружу. Угол — в градусах от вертикали,
 * по часовой стрелке: 0 — вверх, 90 — вправо.
 */
export function domeDirection(angle: number): Point {
  const radians = (angle * Math.PI) / 180;
  return { x: Math.sin(radians), y: -Math.cos(radians) };
}

/** Точка на луче из центра купола на расстоянии `distance` от центра. */
export function domePoint(angle: number, distance: number): Point {
  const direction = domeDirection(angle);
  return { x: DOME_CENTER.x + direction.x * distance, y: DOME_CENTER.y + direction.y * distance };
}
