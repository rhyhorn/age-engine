import type { Point } from '../math/Point.ts';
import { linear, type Easing } from './easing.ts';

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Точка на отрезке `from` → `to`: `lerp` по каждой координате, без округления. */
export function lerpPoint(from: Point, to: Point, t: number): Point {
  return { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t) };
}

export class Tween {
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly easing: Easing;
  private elapsed = 0;

  constructor(from: number, to: number, duration: number, easing: Easing = linear) {
    this.from = from;
    this.to = to;
    this.duration = duration;
    this.easing = easing;
  }

  get progress(): number {
    return this.duration <= 0 ? 1 : this.elapsed / this.duration;
  }

  get value(): number {
    return lerp(this.from, this.to, this.easing(this.progress));
  }

  get isDone(): boolean {
    return this.progress >= 1;
  }

  update(): void {
    if (!this.isDone) this.elapsed++;
  }

  finish(): void {
    this.elapsed = this.duration;
  }
}
