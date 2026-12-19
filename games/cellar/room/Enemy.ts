import { blink, type FrameBuffer, type Random } from 'age';
import { ENEMY, ENEMY_BULLET, ENEMY_CHARGE, ENEMY_HIT, PLAYER_EYE } from '../palette.ts';
import { fillDisc } from './disc.ts';
import type { Rect } from './geometry.ts';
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
    return { x: this.x, y: this.y, w: SIZE, h: SIZE };
  }

  get dead(): boolean {
    return this.hp <= 0;
  }

  update(targetX: number, targetY: number, bullets: Projectile[]): void {
    if (this.hitFlash > 0) this.hitFlash--;
    this.fireTimer--;
    if (this.fireTimer > 0) return;
    this.fireTimer = FIRE_INTERVAL;
    const cx = this.x + SIZE / 2;
    const cy = this.y + SIZE / 2;
    const dist = Math.hypot(targetX - cx, targetY - cy);
    if (dist === 0) return;
    const vx = ((targetX - cx) / dist) * BULLET_SPEED;
    const vy = ((targetY - cy) / dist) * BULLET_SPEED;
    bullets.push(new Projectile(cx, cy, vx, vy, 3, BULLET_LIFE, ENEMY_BULLET));
  }

  hit(): void {
    this.hp--;
    this.hitFlash = HIT_FLASH_TICKS;
  }

  draw(screen: FrameBuffer, tick: number): void {
    const charging = this.fireTimer <= CHARGE_TICKS && blink(tick, 3);
    const color = this.hitFlash > 0 ? ENEMY_HIT : charging ? ENEMY_CHARGE : ENEMY;
    const r = SIZE / 2;
    fillDisc(screen, this.x + r, this.y + r, r - 1, color);
    screen.fillRect(this.x + 4, this.y + 5, 2, 3, PLAYER_EYE);
    screen.fillRect(this.x + SIZE - 6, this.y + 5, 2, 3, PLAYER_EYE);
  }
}
