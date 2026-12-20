import type { Bitmap } from "./Bitmap.ts";
import { alphaOf, mixColor, type Color } from "./color.ts";
import { rasterizer } from "./Rasterizer.ts";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./screen.ts";
import { OPAQUE_ALPHA_THRESHOLD, opaqueSpans } from "./spans.ts";
import type { Sprite } from "./Sprite.ts";
import { AFFINE_ONE, affineSpan, normalizeAngle, pivotPixel, type SpriteTransform } from "./transform.ts";

/** Точность положения линии: доли пикселя целым числом, чтобы JS и C считали одинаково. */
const LINE_ONE = 65536;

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

  /**
   * Сместить все пиксели к цвету `color`; `amount` — от 0 (как есть) до 1
   * (сплошной `color`). Дорого: не для каждого кадра.
   */
  darken(color: Color, amount: number): void {
    const { pixels } = this;
    // Разных цветов в кадре мало, поэтому каждый смешивается один раз, а для
    // соседних одинаковых пикселей не нужен и поиск. Замер в QuickJS на кадре
    // игры: 13 мс против 114 мс, если смешивать каждый пиксель.
    const darkened = new Map<Color, Color>();
    let lastColor: Color | null = null;
    let lastDark = color;
    for (let i = 0; i < pixels.length; i++) {
      const pixel = pixels[i]!;
      if (pixel !== lastColor) {
        let dark = darkened.get(pixel);
        if (dark === undefined) {
          dark = mixColor(pixel, color, amount);
          darkened.set(pixel, dark);
        }
        lastColor = pixel;
        lastDark = dark;
      }
      pixels[i] = lastDark;
    }
  }

  setPixel(x: number, y: number, color: Color): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
      return;
    }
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

  fillCircle(x: number, y: number, radius: number, color: Color): void {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const r = Math.floor(radius);
    // r*r + r вместо r*r даёт более круглую форму на маленьких радиусах.
    const limit = r * r + r;
    let half = 0;
    for (let dy = -r; dy <= r; dy++) {
      while ((half + 1) * (half + 1) + dy * dy <= limit) half++;
      while (half * half + dy * dy > limit) half--;
      this.fillRect(cx - half, cy + dy, half * 2 + 1, 1, color);
    }
  }

  /** Линия толщиной `width` от (x0, y0) до (x1, y1); координаты можно дробные. Концы срезаны по вертикали или горизонтали. */
  drawLine(x0: number, y0: number, x1: number, y1: number, width: number, color: Color): void {
    const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
    // Вдоль линии — ось, по которой она длиннее: так в ней нет разрывов.
    const [fromAlong, fromAcross, toAlong, toAcross] = steep ? [y0, x0, y1, x1] : [x0, y0, x1, y1];
    const slope = toAlong === fromAlong ? 0 : (toAcross - fromAcross) / (toAlong - fromAlong);
    const size = Math.max(1, Math.round(width * Math.sqrt(1 + slope * slope)));

    const first = Math.max(0, Math.floor(Math.min(fromAlong, toAlong)));
    const end = Math.min(steep ? this.height : this.width, Math.floor(Math.max(fromAlong, toAlong)) + 1);
    if (first >= end) return;
    const center = fromAcross + (first + 0.5 - fromAlong) * slope;
    const position = Math.round((center - size / 2 + 0.5) * LINE_ONE);
    const step = Math.round(slope * LINE_ONE);

    const native = rasterizer();
    if (native) {
      native.line(this.pixels, this.width, this.height, steep ? 1 : 0, first, end, position, step, size, color);
      return;
    }
    for (let along = first; along < end; along++) {
      const across = Math.floor((position + (along - first) * step) / LINE_ONE);
      if (steep) this.fillRect(across, along, size, 1, color);
      else this.fillRect(along, across, 1, size, color);
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, color: Color): void {
    this.fillRect(x, y, w, 1, color);
    this.fillRect(x, y + h - 1, w, 1, color);
    this.fillRect(x, y + 1, 1, h - 2, color);
    this.fillRect(x + w - 1, y + 1, 1, h - 2, color);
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

  /** Спрайт с центром в (x, y); координаты можно дробные. */
  drawSpriteCentered(sprite: Sprite, x: number, y: number): void {
    this.drawSprite(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));
  }

  /**
   * Спрайт с поворотом вокруг точки опоры и отражением. Точка опоры встаёт в
   * (x, y). Без поворота и отражения — то же, что drawSprite(sprite, x − pivotX, y − pivotY).
   */
  drawSpriteTransformed(sprite: Sprite, x: number, y: number, transform: SpriteTransform): void {
    const angle = normalizeAngle(transform.angle ?? 0);
    const pivotX = pivotPixel(sprite.width, transform.pivotX, transform.anchorX);
    const pivotY = pivotPixel(sprite.height, transform.pivotY, transform.anchorY);
    const flipX = transform.flipX ?? false;
    if (angle === 0 && !flipX) {
      this.drawSprite(sprite, Math.floor(x) - pivotX, Math.floor(y) - pivotY);
      return;
    }

    const span = affineSpan(
      sprite.width, sprite.height, pivotX, pivotY, Math.floor(x), Math.floor(y), angle, this.width, this.height,
    );
    if (!span) return;
    const { x0, y0, x1, y1, u0, v0, duX, dvX, duY, dvY } = span;
    const src = sprite.image.pixels;
    const srcWidth = sprite.image.width;

    const native = rasterizer();
    if (native) {
      native.affine(
        this.pixels, this.width, src, srcWidth, sprite.x, sprite.y, sprite.width, sprite.height, flipX ? 1 : 0,
        x0, y0, x1, y1, u0, v0, duX, dvX, duY, dvY,
      );
      return;
    }
    for (let yy = y0; yy < y1; yy++) {
      let u = u0 + (yy - y0) * duY;
      let v = v0 + (yy - y0) * dvY;
      const dstRow = yy * this.width;
      for (let xx = x0; xx < x1; xx++, u += duX, v += dvX) {
        const col = Math.floor(u / AFFINE_ONE);
        const row = Math.floor(v / AFFINE_ONE);
        if (col < 0 || row < 0 || col >= sprite.width || row >= sprite.height) continue;
        const srcCol = flipX ? sprite.width - 1 - col : col;
        const color = src[(sprite.y + row) * srcWidth + sprite.x + srcCol]!;
        if (alphaOf(color) >= OPAQUE_ALPHA_THRESHOLD) this.pixels[dstRow + xx] = color;
      }
    }
  }

  /**
   * Заполнить буфер картинкой того же размера, заменив в ней цвета:
   * ключ `colors` — цвет в `src`, значение — новый. Остальные цвета не меняются.
   */
  copyRecolored(src: Bitmap, colors: ReadonlyMap<Color, Color>): void {
    if (src.width !== this.width || src.height !== this.height) {
      throw new Error(`copyRecolored: картинка ${src.width}×${src.height}, а буфер ${this.width}×${this.height}`);
    }
    const native = rasterizer();
    if (native) {
      native.recolor(this.pixels, src.pixels, Uint32Array.from(colors.keys()), Uint32Array.from(colors.values()));
      return;
    }
    for (let i = 0; i < src.pixels.length; i++) {
      const color = src.pixels[i]!;
      this.pixels[i] = colors.get(color) ?? color;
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
