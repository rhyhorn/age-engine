import { easeInQuad, lerpPoint, type Point } from 'age';
import { enemyPosition } from './layout.ts';

/** Пауза, чтобы был виден последний положенный кубик. */
const PAUSE_TICKS = 20;
const LEAVE_TICKS = 24;
/** Карта целиком выше края экрана. */
const GONE_Y = -80;

/** Карта погибшего врага улетает вверх. */
export class EnemyExit {
  /** Место врага на доске. */
  readonly index: number;
  private ticks = 0;

  constructor(index: number) {
    this.index = index;
  }

  get isDone(): boolean {
    return this.ticks >= PAUSE_TICKS + LEAVE_TICKS;
  }

  get position(): Point {
    const seat = enemyPosition(this.index);
    return lerpPoint(seat, { x: seat.x, y: GONE_Y }, easeInQuad(Math.max(0, this.ticks - PAUSE_TICKS) / LEAVE_TICKS));
  }

  update(): void {
    this.ticks++;
  }
}
