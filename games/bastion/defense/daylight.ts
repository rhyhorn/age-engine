import { FrameBuffer, Sprite, clamp, mixColor, type Color } from 'age';

/** Цвет, который меняется со временем суток. */
export interface DayNightColor {
  readonly day: Color;
  readonly night: Color;
}

/** `night` — время суток: 0 — день, 1 — ночь. */
export function colorAt({ day, night: dark }: DayNightColor, night: number): Color {
  return mixColor(day, dark, night);
}

/** Сколько оттенков между днём и ночью. */
const SHADE_COUNT = 12;

/**
 * Картинка, которая перекрашивается от дня к ночи. Рисуется один раз, дневными
 * цветами, а дальше в ней только заменяются цвета: перерисовка и новый разбор
 * прозрачности на Miyoo давали бы рывок на каждом оттенке.
 */
export class DayNightSprite {
  private readonly dayImage: FrameBuffer;
  private readonly colors: readonly DayNightColor[];
  private readonly image: FrameBuffer;
  private readonly sprite: Sprite;
  private shade = -1;

  /** `colors` — все меняющиеся цвета картинки; дневные не должны совпадать ни между собой, ни с постоянными. */
  constructor(dayImage: FrameBuffer, colors: readonly DayNightColor[]) {
    this.dayImage = dayImage;
    this.colors = colors;
    this.image = new FrameBuffer(dayImage.width, dayImage.height);
    this.sprite = new Sprite(this.image);
  }

  at(night: number): Sprite {
    const shade = Math.round(clamp(night, 0, 1) * (SHADE_COUNT - 1));
    if (shade !== this.shade) {
      this.shade = shade;
      const time = shade / (SHADE_COUNT - 1);
      this.image.copyRecolored(this.dayImage, new Map(this.colors.map((color) => [color.day, colorAt(color, time)])));
    }
    return this.sprite;
  }
}
