import { FrameBuffer, Random, SCREEN_HEIGHT, SCREEN_WIDTH, clamp, lerp } from 'age';
import { GROUND, GROUND_DEEP, GROUND_EDGE, GROUND_LIGHT, GROUND_SHADE, STONE, STONE_LIGHT } from '../palette.ts';
import { colorAt } from './daylight.ts';
import { DOME_CENTER, DOME_RADIUS } from './dome.ts';
import type { View } from './View.ts';

const GROUND_SEED = 7;
/** Бугры над линией земли, в пикселях мира: выше нельзя — вдоль земли проходит луч. */
const BUMP_HEIGHT = 2;
/** Над входом в шахту земля ровная, дальше бугры постепенно вырастают: расстояния от середины купола. */
const FLAT_DISTANCE = 15;
const BUMPY_DISTANCE = 25;
/** Земля, присыпанная к краям цоколя: высота у самой стены и ширина насыпи. */
export const HEAP_HEIGHT = 4;
const HEAP_WIDTH = 10;
/** Слои грунта: на какой глубине от линии земли начинаются и насколько неровна граница. */
const SHADE_TOP = { depth: 7, spread: 4 };
const DEEP_TOP = { depth: 19, spread: 5 };
const STONE_COUNT = 45;

const CEILING_SEED = 17;
/**
 * Нижний край грунта чуть выше сетки кубов: на сколько самое большее и самое
 * меньшее. Голова игрока выступает за сетку на 2 пикселя.
 */
export const CEILING_HEIGHT = 6;
const CEILING_MIN = 2;

/** Земля перед цоколем: рисуется после него и присыпает его низ. */
export function drawGround(image: FrameBuffer, view: View, night: number): void {
  const random = new Random(GROUND_SEED);
  const soil = colorAt(GROUND, night);
  const edge = colorAt(GROUND_EDGE, night);
  const light = colorAt(GROUND_LIGHT, night);
  const { groundY } = view;
  const { scale } = view.camera;
  const bumps = createRelief(random, 9, 0, BUMP_HEIGHT);
  const shades = createRelief(random, 14, 0, SHADE_TOP.spread);
  const deeps = createRelief(random, 18, 0, DEEP_TOP.spread);
  const center = view.camera.toScreen(DOME_CENTER).x;

  for (let x = 0; x < SCREEN_WIDTH; x++) {
    const toCenter = Math.abs(x + 0.5 - center) / scale;
    const toWall = toCenter - DOME_RADIUS;
    const bump = bumps[x]! * clamp((toCenter - FLAT_DISTANCE) / (BUMPY_DISTANCE - FLAT_DISTANCE), 0, 1);
    const heap = HEAP_HEIGHT * Math.max(0, 1 - Math.abs(toWall) / HEAP_WIDTH);
    const top = groundY - Math.round(Math.max(bump, heap) * scale);
    const shadeTop = groundY + SHADE_TOP.depth + Math.round(shades[x]!);
    const deepTop = groundY + DEEP_TOP.depth + Math.round(deeps[x]!);
    image.fillRect(x, top, 1, shadeTop - top, soil);
    image.fillRect(x, shadeTop, 1, deepTop - shadeTop, GROUND_SHADE);
    image.fillRect(x, deepTop, 1, SCREEN_HEIGHT - deepTop, GROUND_DEEP);
    // Под самым цоколем земля в его тени.
    image.fillRect(x, top, 1, 1, toWall < 0 ? GROUND_SHADE : light);
    image.fillRect(x, top + 1, 1, 1, toWall < 0 ? soil : edge);
  }
  for (let i = 0; i < STONE_COUNT; i++) {
    drawStone(image, random.int(0, SCREEN_WIDTH - 1), random.int(groundY + 4, groundY + DEEP_TOP.depth), random.int(1, 4));
  }
}

/** Камень со светлым верхом и тенью под ним. */
function drawStone(image: FrameBuffer, x: number, y: number, width: number): void {
  image.fillRect(x, y, width, 1, STONE_LIGHT);
  image.fillRect(x, y + 1, width, 1, STONE);
  image.fillRect(x + 1, y + 2, width, 1, GROUND_DEEP);
}

/** Неровный нижний край грунта: сколько строк он занимает в каждом столбце экрана из CEILING_HEIGHT строк над сеткой кубов. */
export function createCeilingEdge(): number[] {
  return createRelief(new Random(CEILING_SEED), 7, 1, CEILING_HEIGHT - CEILING_MIN).map(Math.round);
}

/** Плавная неровная линия во всю ширину экрана: высоты через каждые `step` пикселей, между ними — прямые. */
function createRelief(random: Random, step: number, min: number, max: number): number[] {
  const knots = Array.from({ length: Math.ceil(SCREEN_WIDTH / step) + 1 }, () => lerp(min, max, random.next()));
  return Array.from({ length: SCREEN_WIDTH }, (_, x) => {
    const index = Math.floor(x / step);
    return lerp(knots[index]!, knots[index + 1]!, x / step - index);
  });
}
