import type { FrameBuffer, Point } from 'age';
import { DOME_CENTER, DOME_RADIUS } from './dome.ts';
import type { View } from './View.ts';

const SPEED = 2;
export const SHOT_DAMAGE = 5;

/** Снаряд летуна: летит по прямой к центру купола и разбивается о его поверхность. */
export class Shot {
  private readonly direction: Point;
  private distance: number;

  constructor(from: Point) {
    const dx = from.x - DOME_CENTER.x;
    const dy = from.y - DOME_CENTER.y;
    this.distance = Math.sqrt(dx * dx + dy * dy);
    this.direction = { x: dx / this.distance, y: dy / this.distance };
  }

  get position(): Point {
    return {
      x: DOME_CENTER.x + this.direction.x * this.distance,
      y: DOME_CENTER.y + this.direction.y * this.distance,
    };
  }

  get hasHitDome(): boolean {
    return this.distance <= DOME_RADIUS;
  }

  update(): void {
    this.distance = Math.max(DOME_RADIUS, this.distance - SPEED);
  }

  draw(screen: FrameBuffer, view: View): void {
    const { charge } = view.sprites;
    const { x, y } = view.camera.toScreen(this.position);
    screen.drawSpriteCentered(charge[charge.length - 1]!, x, y);
  }
}
