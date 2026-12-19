import { contains, type Color, type FrameBuffer, type Rect } from 'age';
import { INNER } from './geometry.ts';

export class Projectile {
  x: number;
  y: number;
  alive = true;
  private readonly vx: number;
  private readonly vy: number;
  private readonly radius: number;
  private readonly color: Color;
  private life: number;

  constructor(x: number, y: number, vx: number, vy: number, radius: number, life: number, color: Color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.radius = radius;
    this.life = life;
    this.color = color;
  }

  get bounds(): Rect {
    return { x: this.x - this.radius, y: this.y - this.radius, width: this.radius * 2 + 1, height: this.radius * 2 + 1 };
  }

  update(): void {
    this.x += this.vx;
    this.y += this.vy;
    this.life--;
    if (this.life <= 0 || !contains(INNER, this.bounds)) this.alive = false;
  }

  draw(screen: FrameBuffer): void {
    screen.fillCircle(this.x, this.y, this.radius, this.color);
  }
}
