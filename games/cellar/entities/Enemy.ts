import { blink, directionTo, type FrameBuffer, type Point, type Random, type Rect } from 'age';
import { ENEMY, ENEMY_BULLET, ENEMY_CHARGE, ENEMY_HIT, PLAYER_EYE } from '../palette.ts';
import { Projectile } from './Projectile.ts';

const SIZE = 14;
const MAX_HP = 4;
const FIRE_INTERVAL = 110;
/** Первый выстрел не сразу: игрок только что вошёл в дверь. */
const FIRST_SHOT_DELAY = 70;
/** Столько тиков до выстрела враг мигает, предупреждая о нём. */
const CHARGE_TICKS = 24;
const BULLET_SPEED = 1.2;
const BULLET_LIFE = 600;
const HIT_FLASH_TICKS = 6;

export class Enemy {
  readonly x: number;
  readonly y: number;
  private hp = MAX_HP;
  private fireTimer: number;
  private hitFlash = 0;

  constructor(x: number, y: number, rng: Random) {
    this.x = x;
    this.y = y;
    this.fireTimer = FIRST_SHOT_DELAY + rng.int(0, 30);
  }

  static readonly SIZE = SIZE;

  get bounds(): Rect {
    return { x: this.x, y: this.y, width: SIZE, height: SIZE };
  }

  get dead(): boolean {
    return this.hp <= 0;
  }

  update(target: Point, bullets: Projectile[]): void {
    if (this.hitFlash > 0) this.hitFlash--;
    this.fireTimer--;
    if (this.fireTimer > 0) return;
    this.fireTimer = FIRE_INTERVAL;
    const center = { x: this.x + SIZE / 2, y: this.y + SIZE / 2 };
    const { x, y } = directionTo(center, target);
    // Игрок ровно в центре врага: снаряд без направления завис бы на месте.
    if (x === 0 && y === 0) return;
    bullets.push(
      new Projectile(center.x, center.y, x * BULLET_SPEED, y * BULLET_SPEED, 3, BULLET_LIFE, ENEMY_BULLET),
    );
  }

  hit(): void {
    this.hp--;
    this.hitFlash = HIT_FLASH_TICKS;
  }

  draw(screen: FrameBuffer, tick: number): void {
    const charging = this.fireTimer <= CHARGE_TICKS && blink(tick, 3);
    const color = this.hitFlash > 0 ? ENEMY_HIT : charging ? ENEMY_CHARGE : ENEMY;
    const r = SIZE / 2;
    screen.fillCircle(this.x + r, this.y + r, r - 1, color);
    screen.fillRect(this.x + 4, this.y + 5, 2, 3, PLAYER_EYE);
    screen.fillRect(this.x + SIZE - 6, this.y + 5, 2, 3, PLAYER_EYE);
  }
}
