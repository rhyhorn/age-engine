import { alphaOf } from "./color.ts";
import type { Sprite } from "./Sprite.ts";

// Прозрачность у спрайтов двоичная: смешивания цветов нет, пиксель либо
// рисуется, либо нет. Порог посередине, чтобы сглаженные края из
// редакторов не превращались в ореол.
export const OPAQUE_ALPHA_THRESHOLD = 128;

/**
 * Непрерывные отрезки непрозрачных пикселей спрайта, по строкам.
 * Отрезки строки y — пары [начало, конец) в `spans` с индекса
 * `rowStart[y]` до `rowStart[y + 1]`; координаты — внутри спрайта.
 */
export interface OpaqueSpans {
  readonly rowStart: Uint32Array;
  readonly spans: Uint16Array;
}

// Отрезки считаются при первом рисовании спрайта и запоминаются: проверять
// альфу каждого пикселя на каждом кадре — основная цена drawSprite в
// интерпретаторе (QuickJS на Miyoo), а копирование отрезка через set — это
// memcpy внутри движка JS. WeakMap — чтобы не расширять публичный Sprite.
const cache = new WeakMap<Sprite, OpaqueSpans>();

export function opaqueSpans(sprite: Sprite): OpaqueSpans {
  let result = cache.get(sprite);
  if (!result) {
    result = computeSpans(sprite);
    cache.set(sprite, result);
  }
  return result;
}

function computeSpans(sprite: Sprite): OpaqueSpans {
  const { image, width, height } = sprite;
  const rowStart = new Uint32Array(height + 1);
  const spans: number[] = [];

  for (let y = 0; y < height; y++) {
    rowStart[y] = spans.length;
    const row = (sprite.y + y) * image.width + sprite.x;
    let start = -1;
    for (let x = 0; x < width; x++) {
      const opaque = alphaOf(image.pixels[row + x]!) >= OPAQUE_ALPHA_THRESHOLD;
      if (opaque && start < 0) start = x;
      if (!opaque && start >= 0) {
        spans.push(start, x);
        start = -1;
      }
    }
    if (start >= 0) spans.push(start, width);
  }
  rowStart[height] = spans.length;
  return { rowStart, spans: Uint16Array.from(spans) };
}
