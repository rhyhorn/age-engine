import type { Rect } from '../math/Rect.ts';
import type { Bitmap } from './Bitmap.ts';

export type SpriteRegion = Rect;

export class Sprite {
  readonly image: Bitmap;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;

  constructor(image: Bitmap, region?: SpriteRegion) {
    const { x, y, width, height } = region ?? { x: 0, y: 0, width: image.width, height: image.height };
    if (x < 0 || y < 0 || width <= 0 || height <= 0 || x + width > image.width || y + height > image.height) {
      throw new Error(`Sprite: область ${x},${y} ${width}×${height} выходит за картинку ${image.width}×${image.height}`);
    }
    this.image = image;
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  /** Часть этого спрайта; координаты — внутри спрайта. */
  crop(x: number, y: number, width: number, height: number): Sprite {
    if (x < 0 || y < 0 || x + width > this.width || y + height > this.height) {
      throw new Error(`Sprite.crop: область ${x},${y} ${width}×${height} выходит за спрайт ${this.width}×${this.height}`);
    }
    return new Sprite(this.image, { x: this.x + x, y: this.y + y, width, height });
  }
}

export function spriteSheet(image: Bitmap, frameWidth: number, frameHeight: number): Sprite[] {
  const columns = Math.floor(image.width / frameWidth);
  const rows = Math.floor(image.height / frameHeight);
  const frames: Sprite[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      frames.push(
        new Sprite(image, { x: col * frameWidth, y: row * frameHeight, width: frameWidth, height: frameHeight }),
      );
    }
  }
  return frames;
}

/** Спрайты по именам: `names[i]` — имя кадра `frames[i]`. */
export function namedSprites<Name extends string>(
  frames: readonly Sprite[],
  names: readonly Name[],
): Record<Name, Sprite> {
  if (frames.length < names.length) {
    throw new Error(`namedSprites: кадров ${frames.length}, а имён ${names.length}`);
  }
  return Object.fromEntries(names.map((name, i) => [name, frames[i]!])) as Record<Name, Sprite>;
}
