// Картридж-тест: циклы рисования на C (ageHost.raster) дают ту же картинку,
// что JS-путь движка, до пикселя. Запуск — npm run check:raster.
// Каждая случайная сцена рисуется дважды — без растеризатора и с ним — и
// буферы сравниваются. Итог хост печатает через ageHost.fatal.
import { FrameBuffer } from "../src/graphics/FrameBuffer.ts";
import { setRasterizer, type Rasterizer } from "../src/graphics/Rasterizer.ts";
import { Sprite, type SpriteRegion } from "../src/graphics/Sprite.ts";
import { drawText } from "../src/graphics/text.ts";
import type { Bitmap } from "../src/graphics/Bitmap.ts";

interface TestHost {
  readonly raster?: Rasterizer;
  fatal(message: string): void;
}

const SCENES = 500;
const OPS_PER_SCENE = 6;
// Альфа на границе порога (127/128) — самое частое место расхождений.
const ALPHAS = [0, 0, 0, 127, 128, 255, 255, 255, 1, 254];
const ODD_CHARS = "AZaz09 !?~\néЖ\x7f\x1f";

type Op = (fb: FrameBuffer) => void;

const host = (globalThis as { ageHost?: TestHost }).ageHost!;

let seed = 12345;
function random(): number {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return seed / 2 ** 32;
}
const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: readonly T[]) => items[int(0, items.length - 1)]!;
const anyColor = () => int(0, 2 ** 32 - 1) >>> 0;
const coord = () => int(-80, 400) + (random() < 0.3 ? pick([0.25, 0.5, 0.75]) : 0);

function randomImage(maxWidth: number, maxHeight: number, transparent: boolean): Bitmap {
  const width = int(1, maxWidth);
  const height = int(1, maxHeight);
  const pixels = new Uint32Array(width * height);
  const runs = random() < 0.5;
  let alpha = pick(ALPHAS);
  for (let i = 0; i < pixels.length; i++) {
    if (!runs || random() < 0.15) alpha = pick(ALPHAS);
    pixels[i] = transparent ? ((alpha << 24) | int(0, 0xffffff)) >>> 0 : anyColor();
  }
  return { width, height, pixels };
}

function randomLine(): Op {
  const [x0, y0] = [coord(), coord() - 80];
  // Прямые, под 45° и нулевой длины — отдельные случаи в коде линии.
  const [dx, dy] = random() < 0.3 ? pick([[0, 0], [0, 90], [-70, 0], [50, 50], [60, -60]]) : [coord() * 2 - 160, coord() - 160];
  const [width, color] = [pick([0, 0.5, 1, 2, 3.5, 6, 14]), anyColor()];
  return (fb) => fb.drawLine(x0, y0, x0 + dx!, y0 + dy!, width, color);
}

function randomRecolor(): Op {
  const palette = Array.from({ length: 6 }, anyColor);
  const image = new FrameBuffer();
  for (let i = 0; i < image.pixels.length; i++) image.pixels[i] = random() < 0.7 && i > 0 ? image.pixels[i - 1]! : pick(palette);
  // Новый цвет может совпасть с другим заменяемым: замены не должны идти цепочкой.
  const colors = new Map(palette.slice(0, int(0, 6)).map((color) => [color, random() < 0.3 ? pick(palette) : anyColor()]));
  return (fb) => fb.copyRecolored(image, colors);
}

function randomOp(): Op {
  if (random() < 0.2) return randomLine();
  if (random() < 0.03) return randomRecolor();
  const kind = random();
  if (kind < 0.15) {
    const [x, y, w, h, color] = [coord(), coord() - 80, int(-10, 200), int(-10, 150), anyColor()];
    return (fb) => fb.fillRect(x, y, w, h, color);
  }
  if (kind < 0.35) {
    const image = randomImage(random() < 0.5 ? 320 : 400, 300, false);
    const x = random() < 0.5 ? 0 : coord();
    const y = coord() - 80;
    return (fb) => fb.blit(image, x, y);
  }
  if (kind < 0.65) {
    const image = randomImage(70, 50, true);
    let region: SpriteRegion | undefined;
    if (random() < 0.5) {
      const rx = int(0, image.width - 1);
      const ry = int(0, image.height - 1);
      region = { x: rx, y: ry, width: int(1, image.width - rx), height: int(1, image.height - ry) };
    }
    const sprite = new Sprite(image, region);
    const [x, y] = [coord(), coord() - 80];
    return (fb) => fb.drawSprite(sprite, x, y);
  }
  if (kind < 0.8) {
    const sprite = new Sprite(randomImage(60, 50, true));
    // Прямые углы — точные значения таблицы; остальные — любые, в том числе
    // отрицательные, дробные и больше полного оборота.
    const angle = random() < 0.3 ? pick([0, 90, 180, 270, -90]) : int(-400, 400) + pick([0, 0, 0.4, 0.6]);
    const transform = {
      angle,
      pivotX: int(-20, sprite.width + 20),
      pivotY: int(-20, sprite.height + 20),
      flipX: random() < 0.5,
    };
    const [x, y] = [coord(), coord() - 80];
    return (fb) => fb.drawSpriteTransformed(sprite, x, y, transform);
  }
  let text = "";
  for (let i = int(0, 40); i > 0; i--) {
    text += random() < 0.7 ? String.fromCharCode(int(0x20, 0x7e)) : pick([...ODD_CHARS]);
  }
  const [x, y, color] = [coord(), coord() - 80, anyColor()];
  return (fb) => drawText(fb, x, y, text, color);
}

function run(): string {
  if (!host.raster) return "ageHost.raster нет: хост запущен с --no-raster?";
  for (let scene = 0; scene < SCENES; scene++) {
    const background = anyColor();
    const ops = Array.from({ length: OPS_PER_SCENE }, randomOp);

    const reference = new FrameBuffer();
    setRasterizer(null);
    reference.clear(background);
    for (const op of ops) op(reference);

    const native = new FrameBuffer();
    setRasterizer(host.raster);
    native.clear(background);
    for (const op of ops) op(native);

    for (let i = 0; i < reference.pixels.length; i++) {
      if (reference.pixels[i] !== native.pixels[i]) {
        return `РАЗНИЦА: сцена ${scene}, пиксель ${i % reference.width},${Math.floor(i / reference.width)}`;
      }
    }
  }
  return `OK: ${SCENES} сцен совпадают`;
}

let result: string;
try {
  result = run();
} catch (e) {
  result = `ОШИБКА: ${e instanceof Error ? `${e.message}\n${e.stack ?? ""}` : String(e)}`;
}
host.fatal(result);
