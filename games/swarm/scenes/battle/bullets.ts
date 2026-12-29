import { sameCell, type Cell } from '../../rules/grid.ts';
import type { Battle, ShotDirection } from '../../rules/battle.ts';
import { BULLET_LENGTH, BULLET_THICKNESS } from './field.ts';
import { CELL_SIZE, cellX, cellY, FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';

/** Пули на экране: откуда вылетают, где останавливаются, как летят. Попадание обрабатывает сцена. */

/** Сколько пикселей пуля пролетает за тик. */
const BULLET_SPEED = 6;
/** Пуля попадает во врага или в мех, долетев до края его кадра: кадр 16×16 стоит с отступом 2 от краёв клетки. */
const ENEMY_INSET = 2;
/** Летящая пуля. Где она попадёт, считается при вылете. */
export interface Bullet {
  readonly direction: ShotDirection;
  /** Левый верхний угол. */
  x: number;
  y: number;
  /** Где по оси полёта пуля останавливается: у края кадра врага или за краем поля. */
  readonly stop: number;
  /** Клетка врага (у выстрела стрелка — мех), в которую попадёт; `null` — мимо, за край поля. */
  readonly target: Cell | null;
  readonly damage: number;
  /** Попав во врага, делится на две пули — влево и вправо. */
  readonly splits: boolean;
  /** Выстрел стрелка: врага на пути не ранит, в мех — кладёт в сброс карту повреждения. */
  readonly hostile: boolean;
}

/** Чем стреляют: урон и особенности пули. */
export type Shot = Pick<Bullet, 'damage' | 'splits' | 'hostile'>;

export const ENEMY_SHOT: Shot = { damage: 0, splits: false, hostile: true };

/** Куда летят осколки SPLIT. */
export const SPLIT_DIRECTIONS: readonly ShotDirection[] = ['left', 'right'];

/**
 * Пуля из клетки `from` в сторону `direction` по пути `path`: летит до его последней клетки,
 * если там враг (у выстрела стрелка — мех), иначе за край поля. `null` — путь пуст.
 */
export function launchBullet(battle: Battle, from: Cell, direction: ShotDirection, path: readonly Cell[], shot: Shot): Bullet | null {
  if (path.length === 0) return null;
  const last = path[path.length - 1]!;
  const occupied = battle.enemyAt(last) !== undefined || (shot.hostile && sameCell(last, battle.ship));
  const target = occupied ? last : null;
  // Пуля вылетает из середины клетки.
  const along = Math.floor((CELL_SIZE - BULLET_LENGTH) / 2);
  const across = Math.floor((CELL_SIZE - BULLET_THICKNESS) / 2);
  switch (direction) {
    case 'up':
      return {
        ...shot, direction, target,
        x: cellX(from.column) + across,
        y: cellY(from.row),
        stop: target ? cellY(target.row) + CELL_SIZE - ENEMY_INSET : FIELD_Y - BULLET_LENGTH,
      };
    case 'down':
      return {
        ...shot, direction, target,
        x: cellX(from.column) + across,
        y: cellY(from.row) + CELL_SIZE - BULLET_LENGTH,
        stop: target ? cellY(target.row) + ENEMY_INSET - BULLET_LENGTH : FIELD_Y + FIELD_HEIGHT,
      };
    case 'left':
      return {
        ...shot, direction, target,
        x: cellX(from.column) + along,
        y: cellY(from.row) + across,
        stop: target ? cellX(target.column) + CELL_SIZE - ENEMY_INSET : FIELD_X - BULLET_LENGTH,
      };
    case 'right':
      return {
        ...shot, direction, target,
        x: cellX(from.column) + along,
        y: cellY(from.row) + across,
        stop: target ? cellX(target.column) + ENEMY_INSET - BULLET_LENGTH : FIELD_X + FIELD_WIDTH,
      };
  }
}

/** Пуля пролетает свой шаг за тик. Возвращает, долетела ли до места остановки. */
export function moveBullet(bullet: Bullet): boolean {
  if (bullet.direction === 'up') bullet.y -= BULLET_SPEED;
  if (bullet.direction === 'down') bullet.y += BULLET_SPEED;
  if (bullet.direction === 'left') bullet.x -= BULLET_SPEED;
  if (bullet.direction === 'right') bullet.x += BULLET_SPEED;
  return hasLanded(bullet);
}

/** Долетела ли пуля до места остановки. */
function hasLanded(bullet: Bullet): boolean {
  switch (bullet.direction) {
    case 'up':
      return bullet.y <= bullet.stop;
    case 'down':
      return bullet.y >= bullet.stop;
    case 'left':
      return bullet.x <= bullet.stop;
    case 'right':
      return bullet.x >= bullet.stop;
  }
}
