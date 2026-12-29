import { lerp } from 'age';
import { DOME_CENTER } from './dome.ts';

interface Knot {
  /** Расстояние от середины купола. */
  readonly distance: number;
  /** Высота над линией земли. */
  readonly height: number;
}

// Вершины и впадины чередуются с большим перепадом: луч, наведённый на врага
// на холме, проходит над соседней впадиной. У купола земля ровная — там монстр
// бьёт, и горизонтальный луч обязан его доставать. Ниже линии земли впадин
// нет: туда луч не опускается, а под ней начинается шахта.
// Дальние холмы выше ближних: иначе издалека перепад терялся бы в толщине луча.
const LEFT: readonly Knot[] = [
  { distance: 108, height: 0 },
  { distance: 165, height: 34 },
  { distance: 222, height: 2 },
  { distance: 288, height: 48 },
  { distance: 350, height: 10 },
];
const RIGHT: readonly Knot[] = [
  { distance: 112, height: 0 },
  { distance: 150, height: 18 },
  { distance: 185, height: 2 },
  { distance: 245, height: 44 },
  { distance: 305, height: 4 },
  { distance: 350, height: 30 },
];

/** Наклон меряется по точкам на таком расстоянии по обе стороны — примерно по ступням монстра. */
const SLOPE_REACH = 8;

export const TERRAIN_MAX_HEIGHT = Math.max(...[...LEFT, ...RIGHT].map(({ height }) => height));

/** Высота земли над линией GROUND_Y в точке мира `x`. */
export function terrainHeight(x: number): number {
  const knots = x < DOME_CENTER.x ? LEFT : RIGHT;
  const distance = Math.abs(x - DOME_CENTER.x);
  const next = knots.findIndex((knot) => knot.distance > distance);
  if (next === 0) return knots[0]!.height;
  if (next < 0) return knots[knots.length - 1]!.height;
  const from = knots[next - 1]!;
  const to = knots[next]!;
  const progress = (distance - from.distance) / (to.distance - from.distance);
  // Косинус, а не прямая: вершины и впадины получаются округлыми.
  return lerp(from.height, to.height, (1 - Math.cos(progress * Math.PI)) / 2);
}

/** Наклон земли в точке `x`, градусы по часовой стрелке. */
export function terrainAngle(x: number): number {
  const rise = terrainHeight(x + SLOPE_REACH) - terrainHeight(x - SLOPE_REACH);
  return (-Math.atan2(rise, SLOPE_REACH * 2) * 180) / Math.PI;
}
