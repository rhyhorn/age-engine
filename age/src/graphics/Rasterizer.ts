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
   * Спрайт с поворотом: для каждого пикселя экрана в [x0, x1) × [y0, y1) —
   * координаты в спрайте (u, v) в единицах 1/131072 пикселя; у пикселя
   * (x0, y0) это (u0, v0), шаг по x — (duX, dvX), по y — (duY, dvY).
   * Пиксель спрайта — (floor(u / 131072), floor(v / 131072)), при flipX
   * столбец отражается: w − 1 − столбец. Рисуется, если он внутри w × h
   * (область src от srcX, srcY) и его альфа ≥ 128.
   */
  affine(
    dst: Uint32Array, dstWidth: number,
    src: Uint32Array, srcWidth: number, srcX: number, srcY: number, w: number, h: number, flipX: number,
    x0: number, y0: number, x1: number, y1: number,
    u0: number, v0: number, duX: number, dvX: number, duY: number, dvY: number,
  ): void;

  /**
   * Линия толщиной `size`. При steep = 0 это столбцы [from, to), при 1 —
   * строки; поперёк неё столбец (строка) занимает size пикселей начиная с
   * floor(position / 65536). `position` — для `from`, с каждым шагом растёт
   * на `step`. Поперечный край обрезает растеризатор: у каждого столбца он свой.
   */
  line(
    dst: Uint32Array, dstWidth: number, dstHeight: number,
    steep: number, from: number, to: number, position: number, step: number, size: number, color: number,
  ): void;

  /** Скопировать src в dst того же размера, заменив цвета: fromColors[i] → toColors[i]. Остальные — как есть. */
  recolor(dst: Uint32Array, src: Uint32Array, fromColors: Uint32Array, toColors: Uint32Array): void;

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
