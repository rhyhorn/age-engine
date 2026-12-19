import { Tween, easeOutQuad, lerpPoint, type FrameBuffer, type Point, type Sprite } from 'age';

const FLIGHT_TICKS = 9;

interface Flight {
  readonly key: string;
  readonly sprite: Sprite;
  readonly from: Point;
  readonly to: Point;
  delay: number;
  readonly tween: Tween;
}

/**
 * Карты в полёте от колоды к месту. Пока карта летит (и пока ждёт своей
 * очереди), на месте её не рисуют: `isFlying(key)`.
 */
export class CardFlights {
  private flights: Flight[] = [];

  /** `delay` — через сколько тиков карта вылетит. */
  add(key: string, sprite: Sprite, from: Point, to: Point, delay: number): void {
    this.flights.push({ key, sprite, from, to, delay, tween: new Tween(0, 1, FLIGHT_TICKS, easeOutQuad) });
  }

  get isBusy(): boolean {
    return this.flights.length > 0;
  }

  isFlying(key: string): boolean {
    return this.flights.some((flight) => flight.key === key);
  }

  update(): void {
    for (const flight of this.flights) {
      if (flight.delay > 0) flight.delay--;
      else flight.tween.update();
    }
    this.flights = this.flights.filter((flight) => !flight.tween.isDone);
  }

  draw(screen: FrameBuffer): void {
    for (const flight of this.flights) {
      if (flight.delay > 0) continue;
      const { x, y } = lerpPoint(flight.from, flight.to, flight.tween.value);
      screen.drawSprite(flight.sprite, Math.round(x), Math.round(y));
    }
  }
}
