import { spriteSheet, type Bitmap, type SpriteAnimation } from 'age';
import type { Direction } from './board.ts';
import { TILE_SIZE } from './grid.ts';

export type Facing = 'down' | 'up' | 'left' | 'right';
export type Pose = 'idle' | 'walk' | 'push';
export type PlayerAnimations = Readonly<Record<Facing, Readonly<Record<Pose, SpriteAnimation>>>>;

// Строки assets/sprites/player.png сверху вниз; в каждой 5 кадров:
// стоит, шаг левой, шаг правой, толкает (2 кадра).
const ROWS: readonly Facing[] = ['down', 'up', 'left', 'right'];
const FRAMES_PER_ROW = 5;

// Под длительность шагов в LevelScene: шаг 8 тиков, с ящиком — 12. Цикл
// ходьбы из 4 кадров по 4 тика — это два шага, поэтому ноги чередуются от
// клетки к клетке. Толкание — кадр на клетку.
const WALK_FRAME_TICKS = 4;
const PUSH_FRAME_TICKS = 12;

export function slicePlayer(image: Bitmap): PlayerAnimations {
  const frames = spriteSheet(image, TILE_SIZE, TILE_SIZE);
  if (frames.length < ROWS.length * FRAMES_PER_ROW) {
    throw new Error(`player.png: ожидается ${ROWS.length} ряда по ${FRAMES_PER_ROW} кадров 16×16`);
  }

  const result = {} as Record<Facing, Record<Pose, SpriteAnimation>>;
  ROWS.forEach((facing, row) => {
    const [idle, stepA, stepB, pushA, pushB] = frames.slice(row * FRAMES_PER_ROW, (row + 1) * FRAMES_PER_ROW);
    result[facing] = {
      idle: { frames: [idle!], frameDuration: 0 },
      walk: { frames: [stepA!, idle!, stepB!, idle!], frameDuration: WALK_FRAME_TICKS },
      push: { frames: [pushA!, pushB!], frameDuration: PUSH_FRAME_TICKS },
    };
  });
  return result;
}

export function facingOf({ dx, dy }: Direction): Facing {
  if (dx < 0) return 'left';
  if (dx > 0) return 'right';
  return dy < 0 ? 'up' : 'down';
}
