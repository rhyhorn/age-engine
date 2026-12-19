import { Button, clamp, type FrameBuffer, type Input, type Point } from 'age';
import type { Upgrades } from '../upgrades/Upgrades.ts';
import { DOME_RADIUS, domeDirection, domePoint } from './dome.ts';
import { drawLaser, type Beam } from './laser.ts';
import type { View } from './View.ts';

// В крайнем положении луч идёт горизонтально, вдоль земли.
const MAX_ANGLE = 90;
/** Скорость без улучшений, градусов за тик. */
const BASE_SPEED = 1.6;
/** Урон луча без улучшений, за тик. */
const BASE_DAMAGE = 1;
/** За сколько тиков набирается полная скорость. */
const ACCELERATION_TICKS = 8;
// За пушку садятся той же кнопкой A, что и стреляют: без задержки само
// нажатие сразу давало бы выстрел.
const FIRE_DELAY_TICKS = 20;
const FLASH_FRAME_TICKS = 3;
// Насколько основание пушки заходит на рельс, чтобы на дуге не было зазора.
const RAIL_OVERLAP = 2;
const BARREL_LENGTH = 16;
const BASE_RADIUS = DOME_RADIUS - RAIL_OVERLAP;
const MUZZLE_RADIUS = BASE_RADIUS + BARREL_LENGTH;

/** Пушка, скользящая по поверхности купола. */
export class Cannon {
  private readonly upgrades: Upgrades;
  /** Положение на куполе, градусы от вертикали; туда же направлен ствол. */
  private angle = 0;
  /** Градусов за тик. */
  private speed = 0;
  private firing = false;
  /** Сколько тиков ещё нельзя стрелять. */
  private fireDelay = FIRE_DELAY_TICKS;

  constructor(upgrades: Upgrades) {
    this.upgrades = upgrades;
  }

  update(input: Input): void {
    if (this.fireDelay > 0) this.fireDelay--;
    this.firing = this.fireDelay === 0 && input.isDown(Button.A);

    const direction = Number(input.isDown(Button.Right)) - Number(input.isDown(Button.Left));
    const maxSpeed = BASE_SPEED * this.upgrades.factor('cannonSpeed');
    const acceleration = maxSpeed / ACCELERATION_TICKS;
    this.speed += clamp(direction * maxSpeed - this.speed, -acceleration, acceleration);
    this.angle = clamp(this.angle + this.speed, -MAX_ANGLE, MAX_ANGLE);
    if (Math.abs(this.angle) === MAX_ANGLE) this.speed = 0;
  }

  /** Игрок вышел: пушка стоит и не стреляет, а после его возвращения начнёт не сразу. */
  stop(): void {
    this.firing = false;
    this.speed = 0;
    this.fireDelay = FIRE_DELAY_TICKS;
  }

  /** Луч, который сейчас горит; null — пушка не стреляет. */
  get beam(): Beam | null {
    if (!this.firing) return null;
    const damage = BASE_DAMAGE * this.upgrades.factor('laserDamage');
    return { from: this.muzzle, direction: domeDirection(this.angle), damage };
  }

  draw(screen: FrameBuffer, view: View, tick: number): void {
    const { cannon, flash } = view.sprites;
    const base = view.camera.toScreen(domePoint(this.angle, BASE_RADIUS));
    const { beam } = this;

    if (beam) drawLaser(screen, beam, view, tick);
    screen.drawSpriteTransformed(cannon, Math.round(base.x), Math.round(base.y), {
      angle: this.angle,
      anchorX: 0.5,
      anchorY: 1,
    });
    if (beam) {
      const frame = flash[Math.floor(tick / FLASH_FRAME_TICKS) % flash.length]!;
      const { x, y } = view.camera.toScreen(beam.from);
      screen.drawSpriteCentered(frame, x, y);
    }
  }

  private get muzzle(): Point {
    return domePoint(this.angle, MUZZLE_RADIUS);
  }
}
