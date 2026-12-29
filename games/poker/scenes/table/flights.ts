import { easeOutQuad, type Point, type Sprite, type SpriteFlights } from 'age';
import { DECK_POINT } from './layout.ts';

const FLIGHT_TICKS = 9;

/** Карты в полёте; ключ — место на столе. */
export type CardFlights = SpriteFlights<string>;

/** Карта летит из колоды на своё место; `at` — его левый верхний угол, `delay` — через сколько тиков вылетит. */
export function launchCard(flights: CardFlights, key: string, sprite: Sprite, at: Point, delay: number): void {
  flights.launch({
    key,
    sprite,
    from: centerOf(sprite, DECK_POINT),
    to: centerOf(sprite, at),
    ticks: FLIGHT_TICKS,
    easing: easeOutQuad,
    delay,
  });
}

/** Центр спрайта, нарисованного левым верхним углом в `at`. */
function centerOf({ width, height }: Sprite, at: Point): Point {
  return { x: at.x + width / 2, y: at.y + height / 2 };
}
