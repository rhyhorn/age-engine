import type { Health } from './health.ts';

/** Куда смотрит боец: 1 — вправо по линии, -1 — влево. */
export type Facing = 1 | -1;

export function opposite(facing: Facing): Facing {
  return facing === 1 ? -1 : 1;
}

export type Side = 'hero' | 'enemy';

/** Боец на линии. Герой и враги устроены одинаково, поэтому карты работают для любой стороны. */
export interface Fighter {
  readonly id: number;
  readonly side: Side;
  cell: number;
  facing: Facing;
  readonly health: Health;
  /** Сколько урона поглотится до потери сердечек. */
  block: number;
}

export function isOpponent(a: Fighter, b: Fighter): boolean {
  return a.side !== b.side;
}
