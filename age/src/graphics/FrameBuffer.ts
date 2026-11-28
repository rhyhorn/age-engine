import type { Bitmap } from "./Bitmap.ts";
import type { Color } from "./color.ts";
import { rasterizer } from "./Rasterizer.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./screen.ts";
import { opaqueSpans } from "./spans.ts";
import type { Sprite } from "./Sprite.ts";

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
    if (x0 >= x1 || y0 >= y1) return;

    const native = rasterizer();
    if (native) {
      native.fill(this.pixels, this.width, x0, y0, x1, y1, color);
      return;
    }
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
    if (x0 >= x1 || y0 >= y1) return;
    const src = sprite.image.pixels;
    const srcWidth = sprite.image.width;
    const { rowStart, spans } = opaqueSpans(sprite);

    const native = rasterizer();
    if (native) {
      native.copySpans(this.pixels, this.width, src, srcWidth, sprite.x, sprite.y, rowStart, spans, dx, dy, x0, y0, x1, y1);
      return;
    }
    // Видимая часть спрайта по горизонтали, в координатах спрайта.
    const visibleLeft = x0 - dx;
    const visibleRight = x1 - dx;

    for (let yy = y0; yy < y1; yy++) {
      const spriteRow = yy - dy;
      const srcRow = (sprite.y + spriteRow) * srcWidth + sprite.x;
      const dstRow = yy * this.width + dx;
      for (let i = rowStart[spriteRow]!; i < rowStart[spriteRow + 1]!; i += 2) {
        const start = Math.max(spans[i]!, visibleLeft);
        const end = Math.min(spans[i + 1]!, visibleRight);
        if (start < end) this.pixels.set(src.subarray(srcRow + start, srcRow + end), dstRow + start);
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
    if (x0 >= x1 || y0 >= y1) return;

    const native = rasterizer();
    if (native) {
      native.copy(this.pixels, this.width, src.pixels, src.width, x0 - dx, y0 - dy, x0, y0, x1 - x0, y1 - y0);
      return;
    }
    // Картинка во всю ширину буфера (фон) — один непрерывный кусок памяти:
    // одно копирование вместо копирования по строкам.
    if (src.width === this.width && dx === 0) {
      this.pixels.set(src.pixels.subarray((y0 - dy) * src.width, (y1 - dy) * src.width), y0 * this.width);
      return;
    }

    for (let yy = y0; yy < y1; yy++) {
      const srcRow = (yy - dy) * src.width;
      const row = src.pixels.subarray(srcRow + x0 - dx, srcRow + x1 - dx);
      this.pixels.set(row, yy * this.width + x0);
    }
  }
}
