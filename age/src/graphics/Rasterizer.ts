/**
 * Внутренние циклы рисования FrameBuffer, которые платформа может выполнить
 * быстрее, чем интерпретатор JS (нативный хост — на C). Обрезка по краям уже
 * сделана движком: все прямоугольники лежат внутри буферов, поэтому
 * реализация лишь копирует пиксели и обязана давать тот же результат, что
 * JS-путь, до пикселя.
 */
export interface Rasterizer {
  /** Залить прямоугольник [x0, x1) × [y0, y1) цветом. */
  fill(dst: Uint32Array, dstWidth: number, x0: number, y0: number, x1: number, y1: number, color: number): void;

  /** Скопировать w × h пикселей из src (от srcX, srcY) в dst (от dstX, dstY). */
  copy(
    dst: Uint32Array, dstWidth: number,
    src: Uint32Array, srcWidth: number, srcX: number, srcY: number,
    dstX: number, dstY: number, w: number, h: number,
  ): void;

  /**
   * Нарисовать спрайт по отрезкам непрозрачных пикселей. Спрайт — область
   * src с левым верхним углом (srcX, srcY), на экране его угол в (dx, dy);
   * рисуется только видимая часть [x0, x1) × [y0, y1). Отрезки строки r
   * спрайта — пары [начало, конец) в spans от rowStart[r] до rowStart[r + 1].
   */
  copySpans(
    dst: Uint32Array, dstWidth: number,
    src: Uint32Array, srcWidth: number, srcX: number, srcY: number,
    rowStart: Uint32Array, spans: Uint16Array,
    dx: number, dy: number, x0: number, y0: number, x1: number, y1: number,
  ): void;

  /**
   * Глиф шрифта: столбцы — columns[offset + col], бит row — пиксель строки.
   * Рисуются столбцы [colFrom, colTo) и строки [rowFrom, rowTo), угол глифа в (x, y).
   */
  glyph(
    dst: Uint32Array, dstWidth: number, columns: Uint8Array, offset: number,
    x: number, y: number, colFrom: number, colTo: number, rowFrom: number, rowTo: number, color: number,
  ): void;
}

let current: Rasterizer | null = null;

/** Движок ставит растеризатор платформы при запуске игры (runGame). */
export function setRasterizer(rasterizer: Rasterizer | null): void {
  current = rasterizer;
}

export function rasterizer(): Rasterizer | null {
  return current;
}
