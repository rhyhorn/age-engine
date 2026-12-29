import { FrameBuffer, Random, SCREEN_HEIGHT, SCREEN_WIDTH, clamp, lerp } from 'age';
import { GROUND, GROUND_DEEP, GROUND_EDGE, GROUND_LIGHT, GROUND_SHADE, STONE, STONE_LIGHT } from '../../palette.ts';
import { DOME_CENTER, DOME_RADIUS } from '../../entities/dome.ts';
import { TERRAIN_MAX_HEIGHT, terrainHeight } from '../../entities/terrain.ts';
import type { View } from '../../entities/View.ts';

const GROUND_SEED = 7;
/** Мелкие бугры поверх рельефа, в пикселях мира: на высоту врагов они не влияют. */
const BUMP_HEIGHT = 2;
/** Над входом в шахту земля ровная, дальше бугры постепенно вырастают: расстояния от середины купола. */
const FLAT_DISTANCE = 15;
const BUMPY_DISTANCE = 25;
/** Земля, присыпанная к краям цоколя: высота у самой стены и ширина насыпи. */
const HEAP_HEIGHT = 4;
const HEAP_WIDTH = 10;
/** Насколько земля самое большее поднимается над своей линией. */
export const GROUND_RISE = TERRAIN_MAX_HEIGHT + BUMP_HEIGHT;
/** Слои грунта: на какой глубине от линии земли начинаются и насколько неровна граница. */
const SHADE_TOP = { depth: 7, spread: 4 };
const DEEP_TOP = { depth: 19, spread: 5 };
/** Глубокий слой повторяет холмы слабее верхнего. */
const DEEP_RISE = 0.5;
const STONE_COUNT = 90;
/** Насколько далеко в обе стороны от середины купола готов рисунок земли, в пикселях экрана: дальше краёв шахты. */
const REACH = SCREEN_WIDTH;
const STONE_MAX_WIDTH = 4;

const CEILING_SEED = 17;
/**
 * Нижний край грунта чуть выше сетки кубов: на сколько самое большее и самое
 * меньшее. Голова игрока выступает за сетку на 2 пикселя.
 */
export const CEILING_HEIGHT = 6;
const CEILING_MIN = 2;

const PATTERN = createPattern();

/** Цвета земли, которые меняются со временем суток. */
export const GROUND_COLORS = [GROUND, GROUND_EDGE, GROUND_LIGHT];

/** Земля перед цоколем, дневными цветами: рисуется после него и присыпает его низ. */
export function drawGround(image: FrameBuffer, view: View): void {
  const soil = GROUND.day;
  const { groundY } = view;
  const { scale } = view.camera;
  const { bumps, shades, deeps, stones } = PATTERN;
  const center = view.camera.toScreen(DOME_CENTER).x;
  // Столбец экрана, с которого начинается рисунок.
  const left = center - REACH;
  const hillAt = (x: number): number => terrainHeight(view.camera.x + (x + 0.5) / scale) * scale;

  for (let x = 0; x < image.width; x++) {
    const toCenter = Math.abs(x + 0.5 - center) / scale;
    const toWall = toCenter - DOME_RADIUS;
    const bump = bumps[x - left]! * clamp((toCenter - FLAT_DISTANCE) / (BUMPY_DISTANCE - FLAT_DISTANCE), 0, 1);
    const heap = HEAP_HEIGHT * Math.max(0, 1 - Math.abs(toWall) / HEAP_WIDTH);
    const hill = hillAt(x);
    const top = groundY - Math.round(hill + Math.max(bump, heap) * scale);
    const shadeTop = groundY - Math.round(hill) + SHADE_TOP.depth + Math.round(shades[x - left]!);
    const deepTop = groundY - Math.round(hill * DEEP_RISE) + DEEP_TOP.depth + Math.round(deeps[x - left]!);
    image.fillRect(x, top, 1, shadeTop - top, soil);
    image.fillRect(x, shadeTop, 1, deepTop - shadeTop, GROUND_SHADE);
    image.fillRect(x, deepTop, 1, SCREEN_HEIGHT - deepTop, GROUND_DEEP);
    // Под самым цоколем земля в его тени.
    image.fillRect(x, top, 1, 1, toWall < 0 ? GROUND_SHADE : GROUND_LIGHT.day);
    image.fillRect(x, top + 1, 1, 1, toWall < 0 ? soil : GROUND_EDGE.day);
  }
  for (const stone of stones) {
    const x = left + stone.x;
    if (x <= -STONE_MAX_WIDTH || x >= image.width) continue;
    drawStone(image, x, groundY - Math.round(hillAt(x)) + stone.depth, stone.width);
  }
}

/** Случайная часть рисунка. Она одна на все виды, поэтому создаётся один раз. */
function createPattern() {
  const random = new Random(GROUND_SEED);
  return {
    bumps: createRelief(random, REACH * 2, 9, 0, BUMP_HEIGHT),
    shades: createRelief(random, REACH * 2, 14, 0, SHADE_TOP.spread),
    deeps: createRelief(random, REACH * 2, 18, 0, DEEP_TOP.spread),
    stones: Array.from({ length: STONE_COUNT }, () => ({
      x: random.int(0, REACH * 2 - 1),
      depth: random.int(4, DEEP_TOP.depth),
      width: random.int(1, STONE_MAX_WIDTH),
    })),
  };
}

/** Камень со светлым верхом и тенью под ним. */
function drawStone(image: FrameBuffer, x: number, y: number, width: number): void {
  image.fillRect(x, y, width, 1, STONE_LIGHT);
  image.fillRect(x, y + 1, width, 1, STONE);
  image.fillRect(x + 1, y + 2, width, 1, GROUND_DEEP);
}

/** Неровный нижний край грунта шириной `width`: сколько строк он занимает в каждом столбце из CEILING_HEIGHT строк над сеткой кубов. */
export function createCeilingEdge(width: number): number[] {
  return createRelief(new Random(CEILING_SEED), width, 7, 1, CEILING_HEIGHT - CEILING_MIN).map(Math.round);
}

/** Плавная неровная линия шириной `width`: высоты через каждые `step` пикселей, между ними — прямые. */
function createRelief(random: Random, width: number, step: number, min: number, max: number): number[] {
  const knots = Array.from({ length: Math.ceil(width / step) + 1 }, () => lerp(min, max, random.next()));
  return Array.from({ length: width }, (_, x) => {
    const index = Math.floor(x / step);
    return lerp(knots[index]!, knots[index + 1]!, x / step - index);
  });
}
