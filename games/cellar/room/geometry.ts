import { SCREEN_HEIGHT, SCREEN_WIDTH, type DpadDirection, type Point, type Rect } from 'age';

export const HUD_HEIGHT = 24;
export const WALL_SIZE = 12;
export const DOOR_SIZE = 32;

/** Комната целиком, со стенами. */
export const ROOM: Rect = { x: 0, y: HUD_HEIGHT, width: SCREEN_WIDTH, height: SCREEN_HEIGHT - HUD_HEIGHT };

/** Пол, по которому можно ходить. */
export const INNER: Rect = {
  x: ROOM.x + WALL_SIZE,
  y: ROOM.y + WALL_SIZE,
  width: ROOM.width - WALL_SIZE * 2,
  height: ROOM.height - WALL_SIZE * 2,
};

const CENTER_X = ROOM.x + Math.floor(ROOM.width / 2);
const CENTER_Y = ROOM.y + Math.floor(ROOM.height / 2);
const DOOR_X = CENTER_X - DOOR_SIZE / 2;
const DOOR_Y = CENTER_Y - DOOR_SIZE / 2;

/** Проём двери в стене. */
export function doorGap(direction: DpadDirection): Rect {
  switch (direction) {
    case 'up':
      return { x: DOOR_X, y: ROOM.y, width: DOOR_SIZE, height: WALL_SIZE };
    case 'down':
      return { x: DOOR_X, y: INNER.y + INNER.height, width: DOOR_SIZE, height: WALL_SIZE };
    case 'left':
      return { x: ROOM.x, y: DOOR_Y, width: WALL_SIZE, height: DOOR_SIZE };
    case 'right':
      return { x: INNER.x + INNER.width, y: DOOR_Y, width: WALL_SIZE, height: DOOR_SIZE };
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
      return { x: DOOR_X, y: top, width: DOOR_SIZE, height: INNER.y + INNER.height - top };
    case 'down':
      return { x: DOOR_X, y: INNER.y, width: DOOR_SIZE, height: ROOM.y + ROOM.height + WALL_SIZE - INNER.y };
    case 'left':
      return { x: left, y: DOOR_Y, width: INNER.x + INNER.width - left, height: DOOR_SIZE };
    case 'right':
      return { x: INNER.x, y: DOOR_Y, width: ROOM.x + ROOM.width + WALL_SIZE - INNER.x, height: DOOR_SIZE };
  }
}

/** Ушёл ли центр игрока за середину стены — тогда он переходит в соседнюю комнату. */
export function exitedThrough(direction: DpadDirection, cx: number, cy: number): boolean {
  const half = WALL_SIZE / 2;
  switch (direction) {
    case 'up':
      return cy < ROOM.y + half;
    case 'down':
      return cy > ROOM.y + ROOM.height - half;
    case 'left':
      return cx < ROOM.x + half;
    case 'right':
      return cx > ROOM.x + ROOM.width - half;
  }
}

/** Где появится игрок размера size, войдя в комнату через дверь direction. */
export function entryPoint(direction: DpadDirection, size: number): Point {
  const margin = 4;
  switch (direction) {
    case 'up':
      return { x: CENTER_X - size / 2, y: INNER.y + margin };
    case 'down':
      return { x: CENTER_X - size / 2, y: INNER.y + INNER.height - size - margin };
    case 'left':
      return { x: INNER.x + margin, y: CENTER_Y - size / 2 };
    case 'right':
      return { x: INNER.x + INNER.width - size - margin, y: CENTER_Y - size / 2 };
  }
}

export const ROOM_CENTER = { x: CENTER_X, y: CENTER_Y };
