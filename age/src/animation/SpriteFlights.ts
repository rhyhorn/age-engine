import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import type { Sprite } from '../graphics/Sprite.ts';
import type { Point } from '../math/Point.ts';
import { linear, type Easing } from './easing.ts';
import { Tween, lerpPoint } from './Tween.ts';

/** Полёт спрайта на своё место. Время — в тиках. */
export interface SpriteFlight<Key> {
  /** Имя места, куда летит спрайт, — для `isFlyingTo`. */
  readonly key: Key;
  readonly sprite: Sprite;
  /** Где центр спрайта в начале и в конце полёта. */
  readonly from: Point;
  readonly to: Point;
  readonly ticks: number;
  readonly easing?: Easing;
  /** Сколько ждать вылета. До него спрайта не видно, но место уже ждёт его. */
  readonly delay?: number;
}

interface ActiveFlight<Key> {
  readonly key: Key;
  readonly sprite: Sprite;
  readonly from: Point;
  readonly to: Point;
  delay: number;
  readonly progress: Tween;
}

/**
 * Спрайты, которые летят на свои места: карты из колоды, покупка в инвентарь. Модель игры меняется сразу,
 * а место рисуется пустым, пока к нему летят: `isFlyingTo`.
 */
export class SpriteFlights<Key> {
  private flights: ActiveFlight<Key>[] = [];

  get isFlying(): boolean {
    return this.flights.length > 0;
  }

  /** Летит ли спрайт к этому месту или ещё ждёт вылета. */
  isFlyingTo(key: Key): boolean {
    return this.flights.some((flight) => flight.key === key);
  }

  launch({ key, sprite, from, to, ticks, easing = linear, delay = 0 }: SpriteFlight<Key>): void {
    this.flights.push({ key, sprite, from, to, delay, progress: new Tween(0, 1, ticks, easing) });
  }

  update(): void {
    for (const flight of this.flights) {
      if (flight.delay > 0) flight.delay--;
      else flight.progress.update();
    }
    this.flights = this.flights.filter(({ delay, progress }) => delay > 0 || !progress.isDone);
  }

  draw(screen: FrameBuffer): void {
    for (const { sprite, from, to, delay, progress } of this.flights) {
      if (delay > 0) continue;
      const { x, y } = lerpPoint(from, to, progress.value);
      screen.drawSpriteCentered(sprite, x, y);
    }
  }
}
