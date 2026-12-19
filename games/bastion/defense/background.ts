import { FrameBuffer, Random, SCREEN_HEIGHT, SCREEN_WIDTH, lerp, mixColor, type Bitmap, type Color } from 'age';
import {
  GLASS_BOTTOM, GLASS_SHINE, GLASS_TOP, GROUND, GROUND_DEEP, GROUND_EDGE, HILLS_FAR, HILLS_NEAR, LAMP, PLINTH,
  PLINTH_SHADE, RAIL, RAIL_SHADE, SKY_BOTTOM, SKY_TOP, STAR, STAR_DIM, STONE,
} from '../palette.ts';
import { DOME_CENTER, DOME_RADIUS } from './dome.ts';

const SEED = 7;
const SKY_BAND_HEIGHT = 10;
const STAR_COUNT = 70;
const STAR_MAX_Y = 130;
const HILL_STEP = 20;
const STONE_COUNT = 50;
const DEEP_GROUND_Y = 222;

const RAIL_WIDTH = 2;
const RAIL_SHADE_WIDTH = 2;
const SHINE_INNER_RADIUS = 47;
const SHINE_OUTER_RADIUS = 50;
const PLINTH_HALF_WIDTH = DOME_RADIUS + 6;
const PLINTH_HEIGHT = 9;
const LAMP_STEP = 22;

/** Всё неподвижное: небо, холмы, земля и купол. Рисуется один раз, при создании сцены. */
export function createBackground(): Bitmap {
  const image = new FrameBuffer();
  const random = new Random(SEED);
  drawSky(image, random);
  drawHills(image, random, 150, 178, HILLS_FAR);
  drawHills(image, random, 176, 194, HILLS_NEAR);
  drawGround(image, random);
  drawDome(image);
  drawPlinth(image);
  return image;
}

function drawSky(image: FrameBuffer, random: Random): void {
  for (let y = 0; y < DOME_CENTER.y; y += SKY_BAND_HEIGHT) {
    image.fillRect(0, y, SCREEN_WIDTH, SKY_BAND_HEIGHT, mixColor(SKY_TOP, SKY_BOTTOM, y / DOME_CENTER.y));
  }
  for (let i = 0; i < STAR_COUNT; i++) {
    const color = random.next() < 0.3 ? STAR : STAR_DIM;
    image.setPixel(random.int(0, SCREEN_WIDTH - 1), random.int(0, STAR_MAX_Y), color);
  }
}

/** Гряда: ломаная по случайным высотам между `minY` и `maxY`, закрашенная до земли. */
function drawHills(image: FrameBuffer, random: Random, minY: number, maxY: number, color: Color): void {
  let left = random.int(minY, maxY);
  for (let x = 0; x < SCREEN_WIDTH; x += HILL_STEP) {
    const right = random.int(minY, maxY);
    for (let i = 0; i < HILL_STEP; i++) {
      const top = Math.round(lerp(left, right, i / HILL_STEP));
      image.fillRect(x + i, top, 1, DOME_CENTER.y - top, color);
    }
    left = right;
  }
}

function drawGround(image: FrameBuffer, random: Random): void {
  const top = DOME_CENTER.y;
  image.fillRect(0, top, SCREEN_WIDTH, DEEP_GROUND_Y - top, GROUND);
  image.fillRect(0, DEEP_GROUND_Y, SCREEN_WIDTH, SCREEN_HEIGHT - DEEP_GROUND_Y, GROUND_DEEP);
  image.fillRect(0, top, SCREEN_WIDTH, 2, GROUND_EDGE);
  for (let i = 0; i < STONE_COUNT; i++) {
    const x = random.int(0, SCREEN_WIDTH - 1);
    const y = random.int(top + 4, DEEP_GROUND_Y - 3);
    image.fillRect(x, y, random.int(1, 4), random.int(1, 2), STONE);
  }
}

function drawDome(image: FrameBuffer): void {
  for (let y = DOME_CENTER.y - DOME_RADIUS; y < DOME_CENTER.y; y++) {
    for (let x = DOME_CENTER.x - DOME_RADIUS; x < DOME_CENTER.x + DOME_RADIUS; x++) {
      // От центра пикселя, иначе левая и правая половины купола не симметричны.
      const dx = x + 0.5 - DOME_CENTER.x;
      const dy = y + 0.5 - DOME_CENTER.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance <= DOME_RADIUS) image.setPixel(x, y, domeColor(dx, dy, distance));
    }
  }
}

function domeColor(dx: number, dy: number, distance: number): Color {
  if (distance > DOME_RADIUS - RAIL_WIDTH) return RAIL;
  if (distance > DOME_RADIUS - RAIL_WIDTH - RAIL_SHADE_WIDTH) return RAIL_SHADE;
  // Блик — отрезок дуги слева сверху.
  const onShineArc = distance > SHINE_INNER_RADIUS && distance < SHINE_OUTER_RADIUS;
  if (onShineArc && dx < -14 && dy < -18) return GLASS_SHINE;
  const bands = 6;
  const depth = Math.floor((1 + dy / DOME_RADIUS) * bands) / bands;
  return mixColor(GLASS_TOP, GLASS_BOTTOM, depth);
}

function drawPlinth(image: FrameBuffer): void {
  const left = DOME_CENTER.x - PLINTH_HALF_WIDTH;
  const width = PLINTH_HALF_WIDTH * 2;
  image.fillRect(left, DOME_CENTER.y, width, PLINTH_HEIGHT, PLINTH_SHADE);
  image.fillRect(left, DOME_CENTER.y, width, 3, PLINTH);
  for (let offset = -2 * LAMP_STEP; offset <= 2 * LAMP_STEP; offset += LAMP_STEP) {
    image.fillRect(DOME_CENTER.x + offset - 2, DOME_CENTER.y + 5, 4, 2, LAMP);
  }
}
