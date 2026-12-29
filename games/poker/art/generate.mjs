// Пиксель-арт покера: стол, заготовки карт, масти, фишка, кнопка дилера.
// Запуск из корня репозитория:
//   node games/poker/art/generate.mjs
// Пишет PNG в games/poker/assets/. Порядок кадров в листах — как в resources.ts.
// Лицевые стороны 52 карт здесь не рисуются: их собирает resources.ts из
// пустой карты, масти и ранга (шрифт движка).
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, setPixel, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const COLORS = {
  k: '#1a1420', // контур, чёрные масти
  r: '#c83030', // красные масти
  w: '#f4f0e6', // лицо карты
  W: '#d8d2c2', // тень лица
  n: '#24356e', // рубашка
  N: '#4a64b0', // узор рубашки
  g: '#f2c14e', // золото фишки
  G: '#b08a2a',
  d: '#f4f0e6', // кнопка дилера
};

const ROOM = '#101418';
const RAIL = '#4a2e1c';
const RAIL_LIGHT = '#6e4528';
const RAIL_DARK = '#2e1c10';
const FELT = '#1f6b45';
const FELT_LINE = '#2a7d53';

const { drawAscii, sheet } = asciiPainter(COLORS);

// --- карты ---

/** Карта со скруглёнными углами: контур, заливка `fill(x, y)` внутри. */
function drawCard(image, left, width, height, fill) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isCorner = (x === 0 || x === width - 1) && (y === 0 || y === height - 1);
      if (isCorner) continue;
      const isEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      setPixel(image, left + x, y, isEdge ? COLORS.k : fill(x, y));
    }
  }
}

function face(width, height) {
  return (x, y) => (y === height - 2 || x === width - 2 ? COLORS.W : COLORS.w);
}

function back(width, height) {
  return (x, y) => {
    const isFrame = x === 1 || y === 1 || x === width - 2 || y === height - 2;
    if (isFrame) return COLORS.w;
    const isLattice = (x + y) % 4 === 0 || (x - y + 400) % 4 === 0;
    return isLattice ? COLORS.N : COLORS.n;
  };
}

/** Лист карты: пустое лицо / рубашка. */
function cardSheet(width, height) {
  const image = createImage(width * 2, height);
  drawCard(image, 0, width, height, face(width, height));
  drawCard(image, width, width, height, back(width, height));
  return image;
}

// Масти в порядке SUITS из entities/card.ts: трефы, бубны, червы, пики.
const SUITS = {
  clubs: [
    '...kkk...',
    '..kkkkk..',
    '..kkkkk..',
    '.k.kkk.k.',
    'kkkkkkkkk',
    'kkkkkkkkk',
    '.kk.k.kk.',
    '....k....',
    '..kkkkk..',
  ],
  diamonds: [
    '....r....',
    '...rrr...',
    '..rrrrr..',
    '.rrrrrrr.',
    'rrrrrrrrr',
    '.rrrrrrr.',
    '..rrrrr..',
    '...rrr...',
    '....r....',
  ],
  hearts: [
    '.rr...rr.',
    'rrrr.rrrr',
    'rrrrrrrrr',
    'rrrrrrrrr',
    '.rrrrrrr.',
    '..rrrrr..',
    '...rrr...',
    '....r....',
    '.........',
  ],
  spades: [
    '....k....',
    '...kkk...',
    '..kkkkk..',
    '.kkkkkkk.',
    'kkkkkkkkk',
    'kkkkkkkkk',
    '.kk.k.kk.',
    '....k....',
    '..kkkkk..',
  ],
};

const SMALL_SUITS = {
  clubs: ['.kkk.', '.kkk.', 'kkkkk', 'kkkkk', '..k..'],
  diamonds: ['..r..', '.rrr.', 'rrrrr', '.rrr.', '..r..'],
  hearts: ['rr.rr', 'rrrrr', 'rrrrr', '.rrr.', '..r..'],
  spades: ['..k..', '.kkk.', 'kkkkk', 'kkkkk', '..k..'],
};

// Кнопка дилера / фишка ставки.
const ICONS = {
  dealer: [
    '..kkkkk..',
    '.kdddddk.',
    'kddkkdddk',
    'kddkdkddk',
    'kddkdkddk',
    'kddkdkddk',
    'kddkkdddk',
    '.kdddddk.',
    '..kkkkk..',
  ],
  chip: [
    '..kkkkk..',
    '.kgggggk.',
    'kgGgggGgk',
    'kggGgGggk',
    'kgggGgggk',
    'kggGgGggk',
    'kgGgggGgk',
    '.kgggggk.',
    '..kkkkk..',
  ],
};

// --- стол ---

function table() {
  const width = 320;
  const height = 240;
  const image = createImage(width, height);
  const cx = 159.5;
  const cy = 104;
  const rx = 156;
  const ry = 98;
  const RAIL_WIDTH = 8;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const outer = Math.sqrt(dx * dx + dy * dy);
      // Нормированное расстояние до края стола в пикселях по малой оси — для ширины борта.
      const fromEdge = (1 - outer) * ry;
      let color = ROOM;
      if (outer <= 1) {
        if (fromEdge < 1) color = RAIL_DARK;
        else if (fromEdge < 3) color = RAIL_LIGHT;
        else if (fromEdge < RAIL_WIDTH) color = RAIL;
        else if (fromEdge < RAIL_WIDTH + 1) color = RAIL_DARK;
        else if (Math.abs(fromEdge - RAIL_WIDTH - 12) < 0.6) color = FELT_LINE;
        else color = FELT;
      }
      setPixel(image, x, y, color);
    }
  }
  return image;
}

const outputs = {
  'sprites/cardLarge.png': cardSheet(26, 36),
  'sprites/cardSmall.png': cardSheet(15, 21),
  'sprites/suits.png': sheet(SUITS, 9),
  'sprites/suitsSmall.png': sheet(SMALL_SUITS, 5),
  'sprites/icons.png': sheet(ICONS, 9),
  'backgrounds/table.png': table(),
};
writePngs(ASSETS_DIR, outputs);
