import { clamp, mixColor, type Color, type Sprite } from 'age';

/** Цвет, который меняется со временем суток. */
export interface DayNightColor {
  readonly day: Color;
  readonly night: Color;
}

/** `night` — время суток: 0 — день, 1 — ночь. */
export function colorAt({ day, night: dark }: DayNightColor, night: number): Color {
  return mixColor(day, dark, night);
}

/** Сколько оттенков рисуется между днём и ночью. */
const SHADE_COUNT = 12;

/** Картинка во всех оттенках от дня до ночи. Оттенок рисуется, когда понадобится впервые, и остаётся готовым. */
export class DayNightSprite {
  private readonly create: (night: number) => Sprite;
  private readonly shades: (Sprite | undefined)[] = [];

  constructor(create: (night: number) => Sprite) {
    this.create = create;
  }

  at(night: number): Sprite {
    const index = Math.round(clamp(night, 0, 1) * (SHADE_COUNT - 1));
    return (this.shades[index] ??= this.create(index / (SHADE_COUNT - 1)));
  }
}
