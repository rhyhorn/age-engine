/**
 * Как нарисовать спрайт с поворотом и отражением. (x, y) в drawSpriteTransformed —
 * точка экрана, куда встаёт точка опоры спрайта.
 */
export type SpriteTransform = RotationAndFlip & PivotX & PivotY;

interface RotationAndFlip {
  /** Угол поворота в градусах, по часовой стрелке. Округляется до целого. По умолчанию 0. */
  readonly angle?: number;
  /** Отразить спрайт по горизонтали внутри его прямоугольника. */
  readonly flipX?: boolean;
}

/**
 * Точка опоры в координатах спрайта (уже отражённого); вокруг неё идёт поворот.
 * По каждой оси — либо pivot в пикселях, либо anchor в долях размера спрайта
 * (0.5 — середина, 1 — правый или нижний край). По умолчанию (0, 0).
 */
type PivotX =
  | { readonly pivotX?: number; readonly anchorX?: never }
  | { readonly anchorX: number; readonly pivotX?: never };
type PivotY =
  | { readonly pivotY?: number; readonly anchorY?: never }
  | { readonly anchorY: number; readonly pivotY?: never };

/** Точка опоры по одной оси, целый пиксель спрайта размером `size`. */
export function pivotPixel(size: number, pivot: number | undefined, anchor: number | undefined): number {
  return Math.floor(anchor === undefined ? (pivot ?? 0) : size * anchor);
}

/**
 * Обход прямоугольника экрана [x0, x1) × [y0, y1) с обратным отображением в
 * спрайт. Координаты в спрайте — целые в единицах 1/AFFINE_ONE пикселя:
 * (u0, v0) — для центра пикселя (x0, y0), шаг по x — (duX, dvX), по y —
 * (duY, dvY). Всё целое, поэтому JS и растеризатор платформы считают одинаково.
 */
export interface AffineSpan {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly u0: number;
  readonly v0: number;
  readonly duX: number;
  readonly dvX: number;
  readonly duY: number;
  readonly dvY: number;
}

export const FIXED_ONE = 65536;
// Координаты считаются в половинах пикселя, чтобы центр пикселя был целым числом.
export const AFFINE_ONE = 2 * FIXED_ONE;

// sin от 0° до 90° в единицах 1/65536. Записан числами, а не через Math.sin:
// у разных движков JS (V8, QuickJS) последние биты Math.sin могут отличаться,
// а картинка обязана совпадать до пикселя на всех платформах.
const QUARTER_SINE = [
  0, 1144, 2287, 3430, 4572, 5712, 6850, 7987, 9121, 10252, 11380, 12505, 13626, 14742, 15855, 16962, 18064, 19161,
  20252, 21336, 22415, 23486, 24550, 25607, 26656, 27697, 28729, 29753, 30767, 31772, 32768, 33754, 34729, 35693,
  36647, 37590, 38521, 39441, 40348, 41243, 42126, 42995, 43852, 44695, 45525, 46341, 47143, 47930, 48703, 49461,
  50203, 50931, 51643, 52339, 53020, 53684, 54332, 54963, 55578, 56175, 56756, 57319, 57865, 58393, 58903, 59396,
  59870, 60326, 60764, 61183, 61584, 61966, 62328, 62672, 62997, 63303, 63589, 63856, 64104, 64332, 64540, 64729,
  64898, 65048, 65177, 65287, 65376, 65446, 65496, 65526, 65536,
];

/** Целый угол 0..359. */
export function normalizeAngle(angle: number): number {
  return ((Math.round(angle) % 360) + 360) % 360;
}

/** Синус целого угла 0..359 в единицах 1/FIXED_ONE. */
export function fixedSin(degrees: number): number {
  if (degrees <= 90) return QUARTER_SINE[degrees]!;
  if (degrees <= 180) return QUARTER_SINE[180 - degrees]!;
  if (degrees <= 270) return -QUARTER_SINE[degrees - 180]!;
  return -QUARTER_SINE[360 - degrees]!;
}

/**
 * Обход для спрайта w × h, у которого точка опоры (pivotX, pivotY) встаёт в
 * точку экрана (px, py) и который повёрнут на angle (целые градусы 0..359).
 * null — спрайт целиком за пределами [0, clipW) × [0, clipH).
 */
export function affineSpan(
  w: number,
  h: number,
  pivotX: number,
  pivotY: number,
  px: number,
  py: number,
  angle: number,
  clipW: number,
  clipH: number,
): AffineSpan | null {
  const sin = fixedSin(angle);
  const cos = fixedSin((angle + 90) % 360);

  // Рамка повёрнутого прямоугольника спрайта; с запасом в пиксель —
  // лишние пиксели отсеются проверкой «внутри спрайта».
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [cx, cy] of [
    [-pivotX, -pivotY],
    [w - pivotX, -pivotY],
    [-pivotX, h - pivotY],
    [w - pivotX, h - pivotY],
  ] as const) {
    const sx = (cx * cos - cy * sin) / FIXED_ONE;
    const sy = (cx * sin + cy * cos) / FIXED_ONE;
    minX = Math.min(minX, sx);
    minY = Math.min(minY, sy);
    maxX = Math.max(maxX, sx);
    maxY = Math.max(maxY, sy);
  }
  const x0 = Math.max(0, px + Math.floor(minX) - 1);
  const y0 = Math.max(0, py + Math.floor(minY) - 1);
  const x1 = Math.min(clipW, px + Math.ceil(maxX) + 1);
  const y1 = Math.min(clipH, py + Math.ceil(maxY) + 1);
  if (x0 >= x1 || y0 >= y1) return null;

  // Обратный поворот центра пикселя (x0, y0) относительно точки опоры:
  // u = dx·cos + dy·sin, v = −dx·sin + dy·cos, где dx, dy — в половинах пикселя.
  const dx = 2 * (x0 - px) + 1;
  const dy = 2 * (y0 - py) + 1;
  return {
    x0,
    y0,
    x1,
    y1,
    u0: pivotX * AFFINE_ONE + dx * cos + dy * sin,
    v0: pivotY * AFFINE_ONE - dx * sin + dy * cos,
    duX: 2 * cos,
    dvX: -2 * sin,
    duY: 2 * sin,
    dvY: 2 * cos,
  };
}
