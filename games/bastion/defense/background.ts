import { FrameBuffer, Random, SCREEN_HEIGHT, SCREEN_WIDTH, Sprite, lerp, type Color } from 'age';
import { HILLS_FAR, HILLS_NEAR, LAMP, LAMP_DIM } from '../palette.ts';
import { DayNightSprite, colorAt } from './daylight.ts';
import { DOME_CENTER, DOME_RADIUS, GROUND_Y } from './dome.ts';
import { drawDome, drawPlinth } from './domeImage.ts';
import { GROUND_RISE, drawGround } from './ground.ts';
import { Sky } from './Sky.ts';
import type { View } from './View.ts';

interface HeightRange {
  readonly min: number;
  readonly max: number;
}

const SKY_SEED = 7;
const HILLS_SEED = 7;
const HILL_STEP = 20;
// Холмы строятся на этой ширине мира, чтобы хватило самому мелкому виду.
const HILLS_LEFT = -160;
const HILLS_RIGHT = 480;
const HILLS_FAR_HEIGHT: HeightRange = { min: 22, max: 50 };
const HILLS_NEAR_HEIGHT: HeightRange = { min: 6, max: 24 };
/** До низа экрана в видах, где земля ниже всего; под землёй этого тоже хватает: дальше шахта. */
const GROUND_HEIGHT = SCREEN_HEIGHT - GROUND_Y;
const LAMP_COUNT = 5;
const LAMP_STEP = 22;
/** Сколько горит каждый огонь, прежде чем загорится следующий. */
const LAMP_TICKS = 20;

/**
 * Фон одного вида: живое небо, холмы, купол, земля перед ним и огни на
 * цоколе. Холмы и купол масштабируются, небо и грунт — нет. Всё, кроме
 * купола, темнеет к ночи.
 */
export class Background {
  private readonly view: View;
  private readonly sideScroll: number;
  private readonly sky: Sky;
  private readonly hills: DayNightSprite;
  private readonly dome: Sprite;
  private readonly ground: DayNightSprite;

  /** `sideScroll` — на сколько пикселей камера может уйти вбок: настолько холмы и земля шире экрана. */
  constructor(view: View, sideScroll: number) {
    this.view = view;
    this.sideScroll = sideScroll;
    const leftmost = view.movedBy(-sideScroll, 0);
    const width = SCREEN_WIDTH + sideScroll * 2;
    this.sky = new Sky(new Random(SKY_SEED), view.groundY);
    this.hills = new DayNightSprite((night) => createHills(leftmost, width, night));
    this.dome = createDome(view);
    this.ground = new DayNightSprite((night) => createGround(leftmost, width, night));
  }

  /** `view` — вид фона, возможно сдвинутый вслед за игроком; `night` — время суток от 0 (день) до 1 (ночь). */
  draw(screen: FrameBuffer, view: View, tick: number, night: number): void {
    const { groundY } = view;
    this.sky.draw(screen, groundY - this.view.groundY, tick, night);
    const left = (this.view.camera.x - view.camera.x) * view.camera.scale - this.sideScroll;
    const hills = this.hills.at(night);
    screen.drawSprite(hills, left, groundY - hills.height);
    const center = view.camera.toScreen(DOME_CENTER);
    screen.drawSprite(this.dome, center.x - this.dome.width / 2, center.y - DOME_RADIUS * view.camera.scale);
    screen.drawSprite(this.ground.at(night), left, groundY - GROUND_RISE);
    drawLamps(screen, view, tick);
  }
}

// Картинки ниже — полосы экрана, а не весь экран: вид для них сдвигается так,
// чтобы верх полосы пришёлся на верх картинки.

function createHills(view: View, width: number, night: number): Sprite {
  const height = HILLS_FAR_HEIGHT.max * view.camera.scale;
  const image = new FrameBuffer(width, height);
  const random = new Random(HILLS_SEED);
  const local = view.movedBy(0, view.groundY - height);
  drawHills(image, random, local, HILLS_FAR_HEIGHT, colorAt(HILLS_FAR, night));
  drawHills(image, random, local, HILLS_NEAR_HEIGHT, colorAt(HILLS_NEAR, night));
  return new Sprite(image);
}

function createDome(view: View): Sprite {
  const { scale } = view.camera;
  const center = view.camera.toScreen(DOME_CENTER);
  const radius = DOME_RADIUS * scale;
  const image = new FrameBuffer(SCREEN_WIDTH, view.groundY - center.y + radius);
  const local = view.movedBy(0, center.y - radius);
  drawDome(image, local);
  drawPlinth(image, local);
  return new Sprite(image).crop(center.x - radius, 0, radius * 2, image.height);
}

function createGround(view: View, width: number, night: number): Sprite {
  const image = new FrameBuffer(width, GROUND_RISE + GROUND_HEIGHT);
  drawGround(image, view.movedBy(0, view.groundY - GROUND_RISE), night);
  return new Sprite(image);
}

/** Гряда: ломаная по случайным высотам над землёй, закрашенная до земли. */
function drawHills(image: FrameBuffer, random: Random, view: View, { min, max }: HeightRange, color: Color): void {
  const heights: number[] = [];
  for (let x = HILLS_LEFT; x <= HILLS_RIGHT; x += HILL_STEP) heights.push(random.int(min, max));

  for (let x = 0; x < image.width; x++) {
    const position = (view.camera.x + x / view.camera.scale - HILLS_LEFT) / HILL_STEP;
    const index = Math.floor(position);
    const height = Math.round(lerp(heights[index]!, heights[index + 1]!, position - index) * view.camera.scale);
    image.fillRect(x, view.groundY - height, 1, height, color);
  }
}

/** Огни цоколя: яркий бежит слева направо. */
function drawLamps(screen: FrameBuffer, view: View, tick: number): void {
  const { scale } = view.camera;
  const { x: centerX, y: top } = view.camera.toScreen(DOME_CENTER);
  const brightest = Math.floor(tick / LAMP_TICKS) % LAMP_COUNT;
  for (let i = 0; i < LAMP_COUNT; i++) {
    const offset = (i - (LAMP_COUNT - 1) / 2) * LAMP_STEP;
    const color = i === brightest ? LAMP : LAMP_DIM;
    screen.fillRect(centerX + (offset - 2) * scale, Math.floor(top + 7 * scale), 4 * scale, 2 * scale, color);
  }
}
