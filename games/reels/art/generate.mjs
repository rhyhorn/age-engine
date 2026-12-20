// Пиксель-арт reels: символы барабанов и значок монеты.
// Запуск из корня репозитория:
//   node games/reels/art/generate.mjs
// Пишет PNG в games/reels/assets/. Символы — листы кадров, порядок — как в view/symbolSprites.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, setPixel, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const OUTLINE = '#3a1c1e';
const GOLD_DARK = '#a8581c';
const GOLD_SHADE = '#d88c24';
const GOLD = '#f8c038';
const GOLD_LIGHT = '#ffe880';
const GOLD_SHINE = '#fffbe0';

function disc(image, cx, cy, radius, color) {
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) setPixel(image, x, y, color);
    }
  }
}

/** Кадры одного размера в ряд. */
function frameSheet(frames) {
  const [{ width, height }] = frames;
  const sheet = createImage(width * frames.length, height);
  frames.forEach((frame, index) => {
    for (let y = 0; y < height; y++) {
      frame.rgba.copy(sheet.rgba, (y * sheet.width + index * width) * 4, y * width * 4, (y + 1) * width * 4);
    }
  });
  return sheet;
}

/**
 * Золото: толстая монета с ромбом на лицевой стороне. `glint` — где сейчас блик: сумма x + y
 * его диагонали; без него монета спокойна.
 */
function gold(glint = null) {
  const image = createImage(30, 32);
  const cx = 14.5;
  const cy = 14.5;
  disc(image, cx, cy + 2, 14.6, OUTLINE);
  disc(image, cx, cy, 14.6, OUTLINE);
  disc(image, cx, cy + 2, 13.3, GOLD_DARK);
  disc(image, cx, cy, 13.3, GOLD);
  disc(image, cx, cy, 10.6, GOLD_SHADE);
  disc(image, cx + 0.5, cy + 1, 9.6, GOLD);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const distance = Math.hypot(x - cx, y - cy);
      const onRim = distance > 11 && distance <= 13.3;
      if (onRim && x + y < 20) setPixel(image, x, y, GOLD_LIGHT);
      const fromCenter = Math.abs(x - cx) + Math.abs(y - cy);
      if (fromCenter <= 6) setPixel(image, x, y, x + y < cx + cy ? GOLD_LIGHT : GOLD_SHADE);
      if (fromCenter <= 3) setPixel(image, x, y, GOLD);
      const inGlint = glint !== null && Math.abs(x + y - glint) <= 2;
      if (inGlint && distance <= 13.3) setPixel(image, x, y, distance > 11 || fromCenter <= 6 ? GOLD_SHINE : GOLD_LIGHT);
    }
  }
  for (const [x, y] of [[6, 6], [7, 5], [5, 7], [8, 4], [4, 8]]) setPixel(image, x, y, GOLD_SHINE);
  return image;
}

const { drawAscii } = asciiPainter({ o: OUTLINE, d: GOLD_SHADE, g: GOLD, l: GOLD_LIGHT, w: GOLD_SHINE });

function coin() {
  const image = createImage(11, 11);
  drawAscii(image, 'coin', [
    '...ooooo...',
    '.oolllggoo.',
    '.olwlggggo.',
    'olwlggggggo',
    'ollggddgggo',
    'olggdllgggo',
    'oggggllggdo',
    'oggggggggdo',
    '.oggggggdo.',
    '.ooggdddoo.',
    '...ooooo...',
  ]);
  return image;
}

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function fill(image, inside, color) {
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) if (inside(x, y)) setPixel(image, x, y, color);
  }
}

/** Эллипс с контуром в 1 пиксель снаружи. */
function outlinedEllipse(image, [cx, cy, rx, ry], color) {
  fill(image, ellipse(cx, cy, rx + 1.1, ry + 1.1), OUTLINE);
  fill(image, ellipse(cx, cy, rx, ry), color);
}

/** Пчела боком, головой вправо. `fold` — насколько опущены крылья: 0 подняты, 1 прижаты к спине. */
function bee(fold = 0) {
  const image = createImage(34, 30);
  fill(image, (x, y) => x >= 1 && x <= 6 && Math.abs(y - 19) <= (x - 1) / 2, OUTLINE);
  const squash = 1 - fold * 0.5;
  const drop = fold * 4;
  const back = fold * 2;
  outlinedEllipse(image, [11 - back, 8 + drop, 5 + fold, 6.5 * squash], '#9cc8e8');
  fill(image, ellipse(10.5 - back, 7 + drop, 3.4 + fold, 4.6 * squash), '#dcf4ff');
  outlinedEllipse(image, [19 - back, 7 + drop, 5 + fold, 6 * squash], '#9cc8e8');
  fill(image, ellipse(18.5 - back, 6 + drop, 3.4 + fold, 4.2 * squash), '#dcf4ff');

  const body = ellipse(14.5, 19, 10.5, 8);
  outlinedEllipse(image, [14.5, 19, 10.5, 8], GOLD);
  fill(image, (x, y) => body(x, y) && y < 15, GOLD_LIGHT);
  fill(image, (x, y) => body(x, y) && y > 23, GOLD_SHADE);
  fill(image, (x, y) => body(x, y) && ((x >= 8 && x <= 10) || (x >= 14 && x <= 16)), OUTLINE);

  outlinedEllipse(image, [25.5, 18, 5.5, 5.5], GOLD);
  fill(image, ellipse(25, 15.5, 3.2, 1.6), GOLD_LIGHT);
  fill(image, (x, y) => x >= 27 && x <= 28 && y >= 16 && y <= 19, OUTLINE);
  setPixel(image, 28, 16, GOLD_SHINE);
  setPixel(image, 25, 21, '#f07858');
  setPixel(image, 26, 21, '#f07858');
  for (const [x, y] of [[26, 11], [27, 10], [28, 9], [29, 9], [30, 12], [31, 11], [32, 11]]) setPixel(image, x, y, OUTLINE);
  return image;
}

/** Цветок: шесть лепестков, стебель с листьями. `sway` — сдвиг головки в сторону, в пикселях. */
function flower(sway = 0) {
  const image = createImage(30, 34);
  const cx = 14.5 + sway;
  const cy = 12;
  fill(image, (x, y) => x >= 12 && x <= 17 && y >= 20 && y <= 33, OUTLINE);
  // Лист с той стороны, куда наклонилась головка, чуть опускается, другой — приподнимается.
  outlinedEllipse(image, [8.5, 28 - sway, 4.5, 2.6], '#4c9c48');
  outlinedEllipse(image, [20.5, 26.5 + sway, 4.5, 2.6], '#4c9c48');
  fill(image, (x, y) => x >= 13 && x <= 16 && y >= 20 && y <= 32, '#4c9c48');
  fill(image, (x, y) => x >= 13 && x <= 14 && y >= 20 && y <= 32, '#88d060');

  const petals = Array.from({ length: 6 }, (_, index) => {
    const angle = (index * Math.PI) / 3 + Math.PI / 6;
    return [cx + Math.cos(angle) * 7, cy + Math.sin(angle) * 7];
  });
  for (const [x, y] of petals) fill(image, ellipse(x, y, 4.9, 4.9), OUTLINE);
  for (const [x, y] of petals) {
    fill(image, ellipse(x, y, 3.9, 3.9), '#d84c88');
    fill(image, ellipse(x - 0.6, y - 0.8, 2.9, 2.9), '#f888b0');
  }
  outlinedEllipse(image, [cx, cy, 4, 4], GOLD);
  fill(image, ellipse(cx - 1, cy - 1, 1.8, 1.8), GOLD_LIGHT);
  return image;
}

writePngs(ASSETS_DIR, {
  'sprites/gold.png': frameSheet([gold(), gold(13), gold(21), gold(29), gold(37), gold(45)]),
  'sprites/bee.png': frameSheet([bee(), bee(0.5), bee(1)]),
  'sprites/flower.png': frameSheet([flower(), flower(-1), flower(1)]),
  'sprites/coin.png': coin(),
});
