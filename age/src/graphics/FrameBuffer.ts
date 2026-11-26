import type { Bitmap } from "./Bitmap.ts";
import { alphaOf, type Color } from "./color.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./screen.ts";
import type { Sprite } from "./Sprite.ts";

// Прозрачность у спрайтов двоичная: смешивания цветов нет, пиксель либо
// рисуется, либо нет. Порог посередине, чтобы сглаженные края из
// редакторов не превращались в ореол.
const OPAQUE_ALPHA_THRESHOLD = 128;

/** Программный кадровый буфер. Всё рисование идёт сюда, платформа лишь выводит его. */
export class FrameBuffer implements Bitmap {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint32Array;

  constructor(width = SCREEN_WIDTH, height = SCREEN_HEIGHT) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint32Array(width * height);
  }

  clear(color: Color): void {
    this.pixels.fill(color);
  }

  setPixel(x: number, y: number, color: Color): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.pixels[y * this.width + x] = color;
  }

  fillRect(x: number, y: number, w: number, h: number, color: Color): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));

    for (let yy = y0; yy < y1; yy++) {
      const row = yy * this.width;
      this.pixels.fill(color, row + x0, row + x1);
    }
  }

  drawSprite(sprite: Sprite, x: number, y: number): void {
    const dx = Math.floor(x);
    const dy = Math.floor(y);
    const x0 = Math.max(0, dx);
    const y0 = Math.max(0, dy);
    const x1 = Math.min(this.width, dx + sprite.width);
    const y1 = Math.min(this.height, dy + sprite.height);
    const src = sprite.image;

    for (let yy = y0; yy < y1; yy++) {
      const srcRow = (sprite.y + yy - dy) * src.width + sprite.x - dx;
      const dstRow = yy * this.width;
      for (let xx = x0; xx < x1; xx++) {
        const color = src.pixels[srcRow + xx]!;
        if (alphaOf(color) >= OPAQUE_ALPHA_THRESHOLD) this.pixels[dstRow + xx] = color;
      }
    }
  }

  blit(src: Bitmap, x: number, y: number): void {
    const dx = Math.floor(x);
    const dy = Math.floor(y);
    const x0 = Math.max(0, dx);
    const y0 = Math.max(0, dy);
    const x1 = Math.min(this.width, dx + src.width);
    const y1 = Math.min(this.height, dy + src.height);
    if (x0 >= x1) return;

    for (let yy = y0; yy < y1; yy++) {
      const srcRow = (yy - dy) * src.width;
      const row = src.pixels.subarray(srcRow + x0 - dx, srcRow + x1 - dx);
      this.pixels.set(row, yy * this.width + x0);
    }
  }
}
