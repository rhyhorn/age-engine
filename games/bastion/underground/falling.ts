import { TILE_SIZE } from './layout.ts';
import type { Mine } from './Mine.ts';

const GRAVITY = 0.15;
const MAX_FALL_SPEED = 3;
const HALF_HEIGHT = 4;

/** Предмет, который падает на дно хода. Координаты — внутри сетки кубов, как у игрока. */
export interface FallingBody {
  x: number;
  y: number;
  fallSpeed: number;
}

export function fall(body: FallingBody, mine: Mine): void {
  body.fallSpeed = Math.min(body.fallSpeed + GRAVITY, MAX_FALL_SPEED);
  const bottom = body.y + body.fallSpeed + HALF_HEIGHT;
  const row = Math.ceil(bottom / TILE_SIZE) - 1;
  if (mine.isSolid(Math.floor(body.x / TILE_SIZE), row)) {
    body.y = row * TILE_SIZE - HALF_HEIGHT;
    body.fallSpeed = 0;
  } else {
    body.y += body.fallSpeed;
  }
}
