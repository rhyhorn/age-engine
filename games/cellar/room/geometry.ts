import { SCREEN_HEIGHT, SCREEN_WIDTH, type DpadDirection } from 'age';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const HUD_HEIGHT = 24;
export const WALL_SIZE = 12;
export const DOOR_SIZE = 32;

/** Комната целиком, со стенами. */
export const ROOM: Rect = { x: 0, y: HUD_HEIGHT, w: SCREEN_WIDTH, h: SCREEN_HEIGHT - HUD_HEIGHT };

/** Пол, по которому можно ходить. */
export const INNER: Rect = {
  x: ROOM.x + WALL_SIZE,
  y: ROOM.y + WALL_SIZE,
  w: ROOM.w - WALL_SIZE * 2,
  h: ROOM.h - WALL_SIZE * 2,
};

const CENTER_X = ROOM.x + Math.floor(ROOM.w / 2);
const CENTER_Y = ROOM.y + Math.floor(ROOM.h / 2);
const DOOR_X = CENTER_X - DOOR_SIZE / 2;
const DOOR_Y = CENTER_Y - DOOR_SIZE / 2;

/** Проём двери в стене. */
export function doorGap(direction: DpadDirection): Rect {
  switch (direction) {
    case 'up':
      return { x: DOOR_X, y: ROOM.y, w: DOOR_SIZE, h: WALL_SIZE };
    case 'down':
      return { x: DOOR_X, y: INNER.y + INNER.h, w: DOOR_SIZE, h: WALL_SIZE };
    case 'left':
      return { x: ROOM.x, y: DOOR_Y, w: WALL_SIZE, h: DOOR_SIZE };
    case 'right':
      return { x: INNER.x + INNER.w, y: DOOR_Y, w: WALL_SIZE, h: DOOR_SIZE };
  }
}

/**
 * Полоса через открытую дверь от противоположной стены до края комнаты и
 * чуть дальше — чтобы центр игрока мог пересечь середину стены. Игрок,
 * целиком стоящий в ней, может зайти в проём.
 */
export function doorLane(direction: DpadDirection): Rect {
  const top = ROOM.y - WALL_SIZE;
  const left = ROOM.x - WALL_SIZE;
  switch (direction) {
    case 'up':
      return { x: DOOR_X, y: top, w: DOOR_SIZE, h: INNER.y + INNER.h - top };
    case 'down':
      return { x: DOOR_X, y: INNER.y, w: DOOR_SIZE, h: ROOM.y + ROOM.h + WALL_SIZE - INNER.y };
    case 'left':
      return { x: left, y: DOOR_Y, w: INNER.x + INNER.w - left, h: DOOR_SIZE };
    case 'right':
      return { x: INNER.x, y: DOOR_Y, w: ROOM.x + ROOM.w + WALL_SIZE - INNER.x, h: DOOR_SIZE };
  }
}

/** Ушёл ли центр игрока за середину стены — тогда он переходит в соседнюю комнату. */
export function exitedThrough(direction: DpadDirection, cx: number, cy: number): boolean {
  const half = WALL_SIZE / 2;
  switch (direction) {
    case 'up':
      return cy < ROOM.y + half;
    case 'down':
      return cy > ROOM.y + ROOM.h - half;
    case 'left':
      return cx < ROOM.x + half;
    case 'right':
      return cx > ROOM.x + ROOM.w - half;
  }
}

/** Где появится игрок размера size, войдя в комнату через дверь direction. */
export function entryPoint(direction: DpadDirection, size: number): { x: number; y: number } {
  const margin = 4;
  switch (direction) {
    case 'up':
      return { x: CENTER_X - size / 2, y: INNER.y + margin };
    case 'down':
      return { x: CENTER_X - size / 2, y: INNER.y + INNER.h - size - margin };
    case 'left':
      return { x: INNER.x + margin, y: CENTER_Y - size / 2 };
    case 'right':
      return { x: INNER.x + INNER.w - size - margin, y: CENTER_Y - size / 2 };
  }
}

export const ROOM_CENTER = { x: CENTER_X, y: CENTER_Y };

export function contains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
