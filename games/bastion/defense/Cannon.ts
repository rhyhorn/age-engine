import { Button, clamp, type FrameBuffer, type Input, type Point } from 'age';
import type { Resources } from '../resources.ts';
import { DOME_RADIUS, domeDirection, domePoint } from './dome.ts';
import { drawLaser, type Beam } from './laser.ts';

// Не до 90°: у самого края пушка наполовину ушла бы в землю.
const MAX_ANGLE = 82;
const MAX_SPEED = 1.6;
const ACCELERATION = 0.2;
const FLASH_FRAME_TICKS = 3;
// Насколько основание пушки заходит на рельс, чтобы на дуге не было зазора.
const RAIL_OVERLAP = 2;
const BARREL_LENGTH = 16;
const BASE_RADIUS = DOME_RADIUS - RAIL_OVERLAP;
const MUZZLE_RADIUS = BASE_RADIUS + BARREL_LENGTH;

/** Пушка, скользящая по поверхности купола. */
export class Cannon {
  /** Положение на куполе, градусы от вертикали; туда же направлен ствол. */
  private angle = 0;
  /** Градусов за тик. */
  private speed = 0;
  private firing = false;

  update(input: Input): void {
    this.firing = input.isDown(Button.A);

    const direction = Number(input.isDown(Button.Right)) - Number(input.isDown(Button.Left));
    const targetSpeed = direction * MAX_SPEED;
    this.speed += clamp(targetSpeed - this.speed, -ACCELERATION, ACCELERATION);
    this.angle = clamp(this.angle + this.speed, -MAX_ANGLE, MAX_ANGLE);
    if (Math.abs(this.angle) === MAX_ANGLE) this.speed = 0;
  }

  /** Луч, который сейчас горит; null — пушка не стреляет. */
  get beam(): Beam | null {
    return this.firing ? { from: this.muzzle, direction: domeDirection(this.angle) } : null;
  }

  draw(screen: FrameBuffer, { cannon, flash }: Resources, tick: number): void {
    const base = domePoint(this.angle, BASE_RADIUS);
    const { beam } = this;

    if (beam) drawLaser(screen, beam, tick);
    screen.drawSpriteTransformed(cannon, Math.round(base.x), Math.round(base.y), {
      angle: this.angle,
      anchorX: 0.5,
      anchorY: 1,
    });
    if (beam) {
      const frame = flash[Math.floor(tick / FLASH_FRAME_TICKS) % flash.length]!;
      screen.drawSpriteCentered(frame, beam.from.x, beam.from.y);
    }
  }

  private get muzzle(): Point {
    return domePoint(this.angle, MUZZLE_RADIUS);
  }
}
