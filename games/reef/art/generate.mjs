// Пиксель-арт reef: плитки фишек, отметки клеток, дно.
// Запуск из корня репозитория:
//   node games/reef/art/generate.mjs
// Пишет PNG в games/reef/assets/. Порядок кадров в листах — как в resources.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, setPixel, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

// Шестиугольник 20×22 с наклоном 2:1 — такие складываются без щелей и
// наложений при шаге 20 по горизонтали и 17 по вертикали.
const HEX_WIDTH = 20;
const HEX_HEIGHT = 22;
const SLOPE_HEIGHT = 5;
const THICKNESS = 3;
const ICON_WIDTH = 14;
const ICON_LEFT = 3;
const ICON_TOP = 5;

const SIDES = [
  { face: '#f2e2bc', light: '#fff6dc', edge: '#b48e5c', rim: '#8a6640', outline: '#4a2c2a' },
  { face: '#34346c', light: '#5254a0', edge: '#20204a', rim: '#14142e', outline: '#e4ecff' },
];

const ICON_COLORS = {
  s: '#e88aa4', // раковина
  S: '#c45c80',
  k: '#7c2c50', // внутри раковины
  p: '#f8f4ff', // жемчужина
  P: '#c8c0e0',
  w: '#ffffff', // блики и глаза
  c: '#e8643c', // краб
  C: '#b8402c',
  f: '#4cb0d8', // летучая рыба
  F: '#2c7cb0',
  u: '#a45cc8', // ёж
  U: '#d498ec',
  e: '#58b868', // угорь
  E: '#348850',
};

/** Симметричные рисунки заданы левой половиной. */
function mirrored(rows) {
  return rows.map((row) => row + [...row].reverse().join(''));
}

const ICONS = {
  pearl: mirrored([
    '....ooo',
    '..oosss',
    '.ossSss',
    '.osSssS',
    'osssSsS',
    'ooooooo',
    'okkkkpp',
    '.okkkpw',
    '.ossppp',
    '.osssPP',
    '..oosss',
    '....ooo',
  ]),
  crab: mirrored([
    '.oo....',
    'oco....',
    'oc..o..',
    'occow..',
    '.ocoo..',
    '..ococc',
    '..occcc',
    'oooccCc',
    'o.occcc',
    '.ooocCC',
    '.o.oooo',
    '...o...',
  ]),
  dart: [
    '.......oo.....',
    '......offo....',
    '.....offfo....',
    'oo..offfo.....',
    'ofooooooooo...',
    'offfffffffwoo.',
    '.offffffffffo.',
    'offFFFFFFFoo..',
    'ofoooooooo....',
    'oo..oFFo......',
    '.....oo.......',
    '..............',
  ],
  urchin: mirrored([
    '......o',
    '..o...o',
    '...o.oo',
    '....ouu',
    '.o.ouuu',
    '..oouUu',
    'ooouuuu',
    '..oouuU',
    '.o.ouuu',
    '....ouu',
    '...o.oo',
    '..o...o',
  ]),
  eel: [
    '..............',
    '..........ooo.',
    '.........oeeeo',
    '..ooo....oeweo',
    '.oeeeo..oeeeo.',
    'oeEeeeo.oeeo..',
    'oeeoeeooeeeo..',
    'oeo.oeeeeEo...',
    '.o...oeeeo....',
    '......ooo.....',
    '..............',
    '..............',
  ],
};

function isInsideHex(x, y) {
  if (x < 0 || y < 0 || x >= HEX_WIDTH || y >= HEX_HEIGHT) return false;
  const fromTip = Math.min(y, HEX_HEIGHT - 1 - y);
  const inset = Math.max(0, 2 * (SLOPE_HEIGHT - fromTip) - 1);
  return x >= inset && x < HEX_WIDTH - inset;
}

/** Глубина пикселя: 0 — снаружи, 1 — крайний, 2 — следующий, 3 — глубже. */
function depthInHex(x, y) {
  if (!isInsideHex(x, y)) return 0;
  for (let depth = 1; depth <= 2; depth++) {
    const around = [[depth, 0], [-depth, 0], [0, depth], [0, -depth]];
    if (around.some(([dx, dy]) => !isInsideHex(x + dx, y + dy))) return depth;
  }
  return 3;
}

function eachHexPixel(draw) {
  for (let y = 0; y < HEX_HEIGHT; y++) {
    for (let x = 0; x < HEX_WIDTH; x++) {
      const depth = depthInHex(x, y);
      if (depth > 0) draw(x, y, depth);
    }
  }
}

function drawTile(image, left, top, side) {
  for (let drop = THICKNESS; drop > 0; drop--) {
    eachHexPixel((x, y) => setPixel(image, left + x, top + y + drop, side.rim));
  }
  eachHexPixel((x, y, depth) => {
    const isTopHalf = y < HEX_HEIGHT / 2;
    const color = depth === 1 ? side.edge : depth === 2 && isTopHalf ? side.light : side.face;
    setPixel(image, left + x, top + y, color);
  });
}

function tiles() {
  const icons = Object.entries(ICONS);
  const frameHeight = HEX_HEIGHT + THICKNESS;
  const image = createImage(HEX_WIDTH * icons.length, frameHeight * SIDES.length);
  SIDES.forEach((side, row) => {
    const { drawAscii } = asciiPainter({ ...ICON_COLORS, o: side.outline });
    icons.forEach(([name, rows], column) => {
      if (rows[0].length !== ICON_WIDTH) throw new Error(`${name}: ширина не ${ICON_WIDTH}`);
      drawTile(image, column * HEX_WIDTH, row * frameHeight, side);
      drawAscii(image, name, rows, column * HEX_WIDTH + ICON_LEFT, row * frameHeight + ICON_TOP);
    });
  });
  return image;
}

const MARKER_PAINTERS = [
  // курсор
  (x, y, depth) => (depth <= 2 ? '#ffd84a' : null),
  // сюда можно пойти
  (x, y, depth) => {
    const isDot = Math.abs(x - 9.5) < 2 && Math.abs(y - 10.5) < 2;
    return depth === 1 || isDot ? '#8cf4c8' : null;
  },
  // последний ход
  (x, y, depth) => (depth === 1 && (x + y) % 4 < 2 ? '#ff9c6c' : null),
  // пустое место в запасе
  (x, y, depth) => (depth === 1 ? '#2c5468' : null),
];

function markers() {
  const image = createImage(HEX_WIDTH * MARKER_PAINTERS.length, HEX_HEIGHT);
  MARKER_PAINTERS.forEach((paint, index) => {
    eachHexPixel((x, y, depth) => {
      const color = paint(x, y, depth);
      if (color) setPixel(image, index * HEX_WIDTH + x, y, color);
    });
  });
  return image;
}

/** Вода: темнее книзу, поверх — линии бликов из наложенных волн. */
function seabed() {
  const bands = ['#1c7080', '#1a6878', '#186070', '#165868', '#145060'];
  const image = createImage(320, 240);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const depth = (y / image.height) * (bands.length - 1);
      const dither = (x + y) % 2 === 0 ? 0.25 : 0.75;
      const band = Math.min(bands.length - 1, Math.floor(depth + dither));
      const wave =
        Math.sin(x / 17 + Math.sin(y / 23) * 2) + Math.sin(y / 13 + Math.sin(x / 29) * 2.4) + Math.sin((x + y) / 31);
      const isGlint = Math.abs(wave) < 0.05;
      setPixel(image, x, y, isGlint ? '#26808e' : bands[band]);
    }
  }
  return image;
}

writePngs(ASSETS_DIR, {
  'sprites/tiles.png': tiles(),
  'sprites/markers.png': markers(),
  'backgrounds/seabed.png': seabed(),
});
