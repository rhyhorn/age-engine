import { FrameBuffer, Random, SCREEN_WIDTH, Sprite, clamp, mixColor, type Color } from 'age';
import { CLOUD, CLOUD_EDGE, SKY_BOTTOM, SKY_TOP, STAR, STAR_DIM } from '../palette.ts';
import { DayNightSprite, colorAt } from './daylight.ts';
import { GROUND_Y } from './dome.ts';

const BAND_HEIGHT = 10;
/** Сколько раз небо перекрашивается от дня до ночи. */
const SKY_LEVELS = 48;
/** С какого времени суток видны звёзды и падают метеоры. */
const STARS_FROM = 0.3;
const METEORS_FROM = 0.7;

const STAR_COUNT = 70;
const STAR_MAX_Y = 130;
/** Мерцает каждая такая по счёту звезда, остальные неподвижны. */
const TWINKLE_EACH = 3;
/** Яркость мерцающей звезды по кругу; null — погасла. */
const TWINKLE_COLORS: readonly (Color | null)[] = [STAR_DIM, STAR, STAR, STAR_DIM, null, null];
const TWINKLE_STEP_TICKS = 24;

const CLOUD_SEED = 5;
const CLOUD_COUNT = 5;
const CLOUD_MIN_SPEED = 0.04;
const CLOUD_MAX_SPEED = 0.1;

const METEOR_PERIOD_TICKS = 540;
const METEOR_TICKS = 28;
const METEOR_SPEED = { x: 5, y: 2 };
/** Хвост: сколько точек и с какой он тускнеет. */
const METEOR_LENGTH = 12;
const METEOR_BRIGHT_LENGTH = 5;

interface Star {
  readonly color: Color;
  readonly x: number;
  readonly y: number;
}

interface Cloud {
  readonly sprites: DayNightSprite;
  readonly startX: number;
  readonly y: number;
  readonly speed: number;
}

/**
 * Небо позади холмов и купола: мерцающие звёзды, облака и падающие звёзды.
 * Всё положение считается из тика, поэтому на паузе небо замирает.
 */
export class Sky {
  /** Неподвижная часть — полосы цвета и немерцающие звёзды — на время суток `paintedLevel`. */
  private readonly image: FrameBuffer;
  private paintedLevel = -1;
  private readonly bands: Color[] = [];
  private readonly steady: readonly Star[];
  private readonly twinkling: readonly Star[];
  private readonly clouds: readonly Cloud[];

  /** `height` — высота неба на экране, до линии земли. */
  constructor(random: Random, height: number) {
    const stars = Array.from({ length: STAR_COUNT }, () => ({
      color: random.next() < 0.3 ? STAR : STAR_DIM,
      x: random.int(0, SCREEN_WIDTH - 1),
      y: random.int(0, STAR_MAX_Y),
    }));
    this.image = new FrameBuffer(SCREEN_WIDTH, height);
    this.twinkling = stars.filter((_, i) => i % TWINKLE_EACH === 0);
    this.steady = stars.filter((_, i) => i % TWINKLE_EACH !== 0);
    this.clouds = createClouds(height);
  }

  /** `offsetY` — сдвиг неба вслед за камерой, `night` — время суток от 0 (день) до 1 (ночь). */
  draw(screen: FrameBuffer, offsetY: number, tick: number, night: number): void {
    const starlight = clamp((night - STARS_FROM) / (1 - STARS_FROM), 0, 1);
    const level = Math.round(night * SKY_LEVELS);
    if (level !== this.paintedLevel) {
      this.paintedLevel = level;
      this.paint(level / SKY_LEVELS, starlight);
    }
    screen.blit(this.image, 0, offsetY);
    if (starlight > 0) this.drawTwinkling(screen, offsetY, tick, starlight);
    if (night >= METEORS_FROM) drawMeteor(screen, offsetY, tick);
    for (const { sprites, startX, y, speed } of this.clouds) {
      const sprite = sprites.at(night);
      const x = ((startX + tick * speed) % (SCREEN_WIDTH + sprite.width)) - sprite.width;
      screen.drawSprite(sprite, Math.floor(x), y + offsetY);
    }
  }

  private paint(night: number, starlight: number): void {
    const { height } = this.image;
    const top = colorAt(SKY_TOP, night);
    const bottom = colorAt(SKY_BOTTOM, night);
    for (let i = 0; i * BAND_HEIGHT < height; i++) {
      const y = i * BAND_HEIGHT;
      this.bands[i] = mixColor(top, bottom, y / height);
      this.image.fillRect(0, y, SCREEN_WIDTH, BAND_HEIGHT, this.bands[i]!);
    }
    for (const { x, y, color } of this.steady) this.image.setPixel(x, y, this.starColor(color, y, starlight));
  }

  private drawTwinkling(screen: FrameBuffer, offsetY: number, tick: number, starlight: number): void {
    this.twinkling.forEach(({ x, y }, i) => {
      const phase = Math.floor(tick / TWINKLE_STEP_TICKS) + i;
      const color = TWINKLE_COLORS[phase % TWINKLE_COLORS.length]!;
      if (color !== null) screen.setPixel(x, y + offsetY, this.starColor(color, y, starlight));
    });
  }

  /** Днём звезда сливается с небом. */
  private starColor(color: Color, y: number, starlight: number): Color {
    const sky = this.bands[Math.floor(y / BAND_HEIGHT)];
    // Под землёй небо ниже, и часть звёзд оказывается за его краем.
    return sky === undefined ? color : mixColor(sky, color, starlight);
  }
}

function drawMeteor(screen: FrameBuffer, offsetY: number, tick: number): void {
  const age = tick % METEOR_PERIOD_TICKS;
  // Ждёт в начале круга, чтобы не пролететь сразу при запуске игры.
  const flight = age - (METEOR_PERIOD_TICKS - METEOR_TICKS);
  if (flight < 0) return;
  // Множители взаимно просты с размахом: соседние полёты начинаются в разных местах.
  const index = Math.floor(tick / METEOR_PERIOD_TICKS);
  const headX = ((index * 97 + 30) % 220) + flight * METEOR_SPEED.x;
  const headY = ((index * 13) % 30) + 4 + flight * METEOR_SPEED.y;
  for (let i = 0; i < METEOR_LENGTH; i++) {
    const y = Math.round(headY - (i * METEOR_SPEED.y) / METEOR_SPEED.x);
    screen.setPixel(headX - i, y + offsetY, i < METEOR_BRIGHT_LENGTH ? STAR : STAR_DIM);
  }
}

function createClouds(skyHeight: number): Cloud[] {
  const random = new Random(CLOUD_SEED);
  return Array.from({ length: CLOUD_COUNT }, (_, i) => {
    const sprites = new DayNightSprite((night) => createCloud(new Random(CLOUD_SEED + i), night));
    // Высоты разложены по порядку, чтобы облака не слипались в одну полосу.
    const height = 24 + i * 17 + random.int(0, 8);
    return {
      sprites,
      startX: ((i * 3) % CLOUD_COUNT) * 80 + random.int(0, 40),
      y: Math.round((height * skyHeight) / GROUND_Y),
      speed: CLOUD_MIN_SPEED + random.next() * (CLOUD_MAX_SPEED - CLOUD_MIN_SPEED),
    };
  });
}

/** Облако: плоское снизу, сверху — бугры разной высоты со светлой кромкой. */
function createCloud(random: Random, night: number): Sprite {
  const body = colorAt(CLOUD, night);
  const rim = colorAt(CLOUD_EDGE, night);
  const width = random.int(44, 76);
  const height = 11;
  const puffs = Array.from({ length: 4 }, (_, i) => ({
    x: ((i + 1) * width) / 5 + random.int(-3, 3),
    radius: random.int(8, 12),
    height: random.int(4, 8),
  }));
  const image = new FrameBuffer(width, height);
  for (let x = 0; x < width; x++) {
    // К краям сходит на нет: средняя полоса толщиной в пару пикселей.
    const edge = Math.min(x, width - 1 - x);
    let top = Math.min(2, Math.floor(edge / 4));
    for (const puff of puffs) {
      const distance = (x - puff.x) / puff.radius;
      if (Math.abs(distance) < 1) top = Math.max(top, Math.round(2 + puff.height * Math.sqrt(1 - distance * distance)));
    }
    const bottom = edge < 6 ? 0 : 1;
    image.fillRect(x, height - 2 - top, 1, top + bottom + 1, body);
    image.setPixel(x, height - 2 - top, rim);
  }
  return new Sprite(image);
}
