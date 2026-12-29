import type { FrameBuffer, Point } from 'age';
import type { Beam } from '../laser.ts';
import type { View } from '../View.ts';

/** Чем враг действует на сцену. */
export interface Attacks {
  /** Выпустить снаряд по куполу из точки. */
  shoot(from: Point): void;
  /** Ударить купол в точке его поверхности и снять `damage` прочности базы. */
  strikeDome(at: Point, damage: number): void;
}

export interface Enemy {
  readonly isDead: boolean;
  readonly position: Point;
  update(beam: Beam | null, view: View, attacks: Attacks): void;
  draw(screen: FrameBuffer, view: View): void;
}
