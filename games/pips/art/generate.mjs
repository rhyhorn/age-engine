// Пиксель-арт pips: фон, карты, портреты, кубики, значки.
// Запуск из корня репозитория:
//   node games/pips/art/generate.mjs
// Пишет PNG в games/pips/assets/. Порядок кадров в листах — как в resources.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, setPixel, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const OUTLINE = '#15131f';

/** Псевдослучайное число 0..1 от координат: рисунок одинаков при каждом запуске. */
function noise(x, y) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

// --- фигуры ---

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const box = (left, top, width, height) => (x, y) => x >= left && x < left + width && y >= top && y < top + height;
/** Трапеция: половина ширины линейно меняется от верха к низу. */
const trapezoid = (cx, top, bottom, halfTop, halfBottom) => (x, y) =>
  y >= top && y <= bottom && Math.abs(x - cx) <= halfTop + ((halfBottom - halfTop) * (y - top)) / (bottom - top);

function fill(image, inside, color) {
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) if (inside(x, y)) setPixel(image, x, y, color);
  }
}

const isOpaque = ({ width, height, rgba }, x, y) =>
  x >= 0 && y >= 0 && x < width && y < height && rgba[(y * width + x) * 4 + 3] > 0;

/** Обвести нарисованное контуром в 1 пиксель снаружи. */
function outline(image) {
  const edge = [];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const touches = isOpaque(image, x - 1, y) || isOpaque(image, x + 1, y) || isOpaque(image, x, y - 1) || isOpaque(image, x, y + 1);
      if (!isOpaque(image, x, y) && touches) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) setPixel(image, x, y, OUTLINE);
}

/** Наложить `source` на `target` с учётом прозрачности. */
function paste(target, source, left, top) {
  for (let y = 0; y < source.height; y++) {
    for (let x = 0; x < source.width; x++) {
      if (!isOpaque(source, x, y)) continue;
      const from = (y * source.width + x) * 4;
      source.rgba.copy(target.rgba, ((top + y) * target.width + left + x) * 4, from, from + 4);
    }
  }
}

// --- карты ---

const CARD_WIDTH = 50;
const CARD_HEIGHT = 74;

function drawCard(image, left, color) {
  for (let y = 0; y < CARD_HEIGHT; y++) {
    for (let x = 0; x < CARD_WIDTH; x++) {
      const fromSide = Math.min(x, CARD_WIDTH - 1 - x);
      const fromTop = Math.min(y, CARD_HEIGHT - 1 - y);
      if (fromSide + fromTop < 2) continue;
      const isEdge = fromSide === 0 || fromTop === 0 || fromSide + fromTop === 2;
      setPixel(image, left + x, y, isEdge ? OUTLINE : color(x, y, Math.min(fromSide, fromTop)));
    }
  }
}

function faceColor(x, y) {
  if (y >= CARD_HEIGHT - 3 || x >= CARD_WIDTH - 2) return '#9fa994';
  if (y === 1 || x === 1) return '#e9ecd6';
  return noise(x, y) > 0.94 ? '#c3cab3' : '#d0d6bf';
}

function backColor(x, y, depth) {
  if (depth === 3) return '#5f8f8a';
  if (depth < 3) return '#22414a';
  // Узор — расходящиеся по воде круги.
  const distance = Math.hypot(x - (CARD_WIDTH - 1) / 2, (y - (CARD_HEIGHT - 1) / 2) * 0.8);
  if (distance < 3) return '#e0b452';
  return Math.floor(distance) % 7 < 2 ? '#3a6a6c' : '#22414a';
}

const cards = createImage(CARD_WIDTH * 2, CARD_HEIGHT);
drawCard(cards, 0, faceColor);
drawCard(cards, CARD_WIDTH, backColor);

// --- портреты ---

const PORTRAIT_WIDTH = 44;
const PORTRAIT_HEIGHT = 40;

/** `shiftX` сдвигает фигуру вправо относительно фона. */
function portrait(top, bottom, drawFigure, shiftX = 0) {
  const image = createImage(PORTRAIT_WIDTH, PORTRAIT_HEIGHT);
  fill(image, () => true, top);
  fill(image, (x, y) => y > 16 + noise(Math.floor(x / 3), 1) * 10, bottom);
  const figure = createImage(PORTRAIT_WIDTH, PORTRAIT_HEIGHT);
  drawFigure(figure);
  outline(figure);
  paste(image, figure, shiftX, 0);
  return image;
}

function drawToad(image) {
  const skin = '#6f8f3c';
  const shade = '#4d6a30';
  const light = '#93ad52';
  const body = ellipse(21.5, 26, 16, 11);
  const belly = ellipse(21.5, 32, 10, 5);
  // Задние лапы, туловище, брюхо.
  fill(image, ellipse(6, 33, 5, 4.5), shade);
  fill(image, ellipse(37, 33, 5, 4.5), shade);
  fill(image, body, skin);
  fill(image, (x, y) => body(x, y) && !ellipse(21.5, 24, 16, 11)(x, y), shade);
  fill(image, belly, '#c9c078');
  fill(image, (x, y) => belly(x, y) && y % 3 === 0, '#ada25f');
  // Передние лапы.
  for (const x of [10, 28]) {
    fill(image, box(x, 31, 5, 6), skin);
    fill(image, box(x - 1, 36, 7, 2), light);
  }
  // Глаза на буграх.
  for (const x of [12, 31]) {
    fill(image, ellipse(x, 16, 5.5, 5.5), skin);
    fill(image, ellipse(x, 16, 3.4, 3.4), '#f0c850');
    fill(image, box(x - 2, 15, 5, 2), OUTLINE);
    fill(image, box(x - 4, 11, 9, 2), shade);
  }
  // Пасть и бородавки.
  fill(image, (x, y) => Math.abs(x - 21.5) < 13 && y === Math.round(26 - ((x - 21.5) / 13) ** 2 * 3), OUTLINE);
  for (const [x, y] of [[19, 18], [23, 21], [8, 27], [34, 26]]) fill(image, box(x, y, 2, 1), light);
  // Гриб на голове.
  fill(image, box(21, 11, 2, 6), '#d8d2bc');
  fill(image, (x, y) => ellipse(21.5, 12, 4, 4)(x, y) && y <= 11, '#b8483c');
  fill(image, box(20, 9, 1, 1), '#f0e0d0');
}

function drawBoatman(image) {
  const cloak = '#34607a';
  const shade = '#244559';
  const light = '#4d83a0';
  const body = trapezoid(18.5, 18, 40, 7, 16);
  const hood = ellipse(18.5, 13.5, 9.5, 10.5);
  const face = ellipse(19.5, 16, 5.5, 5.5);
  // Шест с фонарём.
  fill(image, box(35, 4, 2, 36), '#7a5434');
  fill(image, box(31, 4, 6, 2), '#7a5434');
  fill(image, box(29, 8, 6, 7), '#f2b944');
  fill(image, box(31, 9, 2, 4), '#fff0b0');
  fill(image, box(28, 15, 8, 1), '#8f8a80');
  // Плащ и рука на шесте.
  fill(image, body, cloak);
  fill(image, (x, y) => body(x, y) && (x < 9 || x === 18), shade);
  fill(image, box(25, 25, 9, 4), light);
  fill(image, box(33, 24, 5, 5), '#c98f68');
  // Капюшон и лицо.
  fill(image, hood, cloak);
  fill(image, (x, y) => hood(x, y) && x < 12, shade);
  fill(image, ellipse(19.5, 15, 6.5, 7), OUTLINE);
  fill(image, face, '#c98f68');
  fill(image, (x, y) => face(x, y) && y < 13, '#7c5244');
  for (const x of [17, 21]) fill(image, box(x, 14, 2, 2), OUTLINE);
  // Седая борода и застёжка.
  fill(image, (x, y) => ellipse(19.5, 20, 5.5, 5.5)(x, y) && y > 18, '#c9cdd0');
  fill(image, box(18, 20, 4, 1), '#6a4038');
  fill(image, box(17, 27, 3, 3), '#e0b452');
}

function drawOwl(image) {
  const feather = '#8a6a4c';
  const shade = '#644936';
  const light = '#c9ab7e';
  const body = ellipse(21.5, 24, 11, 13);
  const chest = ellipse(21.5, 28, 7, 8);
  // Ветка.
  fill(image, box(3, 36, 38, 3), '#5a4030');
  // «Уши», туловище, крылья, грудь.
  fill(image, trapezoid(14, 6, 14, 0, 4), shade);
  fill(image, trapezoid(29, 6, 14, 0, 4), shade);
  fill(image, body, feather);
  fill(image, (x, y) => body(x, y) && Math.abs(x - 21.5) > 7, shade);
  fill(image, chest, light);
  fill(image, (x, y) => chest(x, y) && y % 3 === 0 && (x + Math.floor(y / 3)) % 3 === 0, feather);
  // Глаза и клюв.
  for (const x of [16.5, 26.5]) {
    fill(image, ellipse(x, 16.5, 5, 5), light);
    fill(image, ellipse(x, 16.5, 3.4, 3.4), '#f0c850');
    fill(image, ellipse(x, 16.5, 1.6, 1.6), OUTLINE);
  }
  fill(image, trapezoid(21.5, 18, 22, 1.5, 0.5), '#e08a3c');
  // Лапы на ветке.
  for (const x of [17, 24]) fill(image, box(x, 35, 3, 2), '#e08a3c');
}

function drawCrab(image) {
  const shell = '#b5523a';
  const shade = '#85362c';
  const light = '#d9825a';
  const body = ellipse(21.5, 27, 13, 8);
  // Ноги: по три с каждой стороны, концы опущены.
  for (const [y, reach] of [[27, 17], [30, 16], [33, 13]]) {
    for (const side of [-1, 1]) {
      const tip = Math.round(21.5 + side * reach - 0.5);
      fill(image, box(Math.min(21, tip), y, Math.abs(tip - 21) + 1, 2), shade);
      fill(image, box(tip, y, 2, 4), shade);
    }
  }
  // Клешни: рука, кулак и вырез между пальцами.
  for (const side of [-1, 1]) {
    const cx = 21.5 + side * 14.5;
    const claw = ellipse(cx, 13, 5.5, 6.5);
    const notch = (x, y) => y < 13 && Math.abs(x - cx) < (13 - y) * 0.4;
    fill(image, box(Math.round(cx - 1.5), 17, 3, 8), shade);
    fill(image, (x, y) => claw(x, y) && !notch(x, y), shell);
    fill(image, (x, y) => claw(x, y) && !notch(x, y) && y > 16, shade);
  }
  // Глаза на стебельках.
  for (const x of [17, 25]) {
    fill(image, box(x, 16, 2, 5), shade);
    fill(image, box(x - 1, 13, 4, 4), '#f0c850');
    fill(image, box(x, 14, 2, 2), OUTLINE);
  }
  // Панцирь: блик сверху, тень снизу, пятна и рот.
  fill(image, body, shell);
  fill(image, (x, y) => body(x, y) && !ellipse(21.5, 25, 13, 8)(x, y), shade);
  fill(image, (x, y) => body(x, y) && !ellipse(21.5, 28.5, 13, 8)(x, y), light);
  for (const [x, y] of [[13, 25], [28, 25], [21, 23]]) fill(image, box(x, y, 2, 2), light);
  fill(image, box(18, 29, 8, 1), OUTLINE);
}

/** Цапля смотрит влево: справа вверху портрет закрывает плашка атаки. */
function drawHeron(image) {
  const feather = '#7d93a8';
  const shade = '#56697f';
  const light = '#dfe6e4';
  const body = ellipse(27, 24, 11, 6.5);
  // Ноги.
  for (const x of [24, 30]) fill(image, box(x, 29, 1, 11), '#c98a3c');
  fill(image, box(25, 34, 1, 2), '#c98a3c');
  // Хвост, туловище, сложенное крыло.
  fill(image, trapezoid(36, 22, 30, 1, 4), shade);
  fill(image, body, feather);
  fill(image, (x, y) => body(x, y) && ellipse(30, 25, 9, 4)(x, y), shade);
  for (const x of [25, 29, 33]) fill(image, box(x, 25, 3, 1), feather);
  // Изогнутая шея.
  for (let y = 9; y <= 24; y++) {
    const x = Math.round(16.5 + Math.sin((y - 9) / 3.2) * 2.5);
    fill(image, box(x, y, 4, 1), light);
    fill(image, box(x + 3, y, 1, 1), feather);
  }
  // Голова, хохолок, клюв.
  fill(image, ellipse(17, 8, 4.5, 3.5), light);
  fill(image, box(15, 5, 8, 2), OUTLINE);
  fill(image, box(22, 7, 4, 1), OUTLINE);
  fill(image, box(5, 8, 8, 1), '#eeb040');
  fill(image, box(3, 9, 10, 1), '#c9822c');
  fill(image, box(14, 8, 2, 2), OUTLINE);
}

function drawSnail(image) {
  const skin = '#c9a878';
  const shade = '#96744e';
  const shell = ellipse(26, 24, 12, 11);
  // Нога и шея с головой.
  fill(image, (x, y) => ellipse(22, 37, 19, 4)(x, y) && y < 39, skin);
  fill(image, box(6, 37, 33, 2), shade);
  fill(image, ellipse(9, 29, 4.5, 8), skin);
  // Рожки с глазами, рот.
  for (const x of [5, 11]) {
    fill(image, box(x, 15, 1, 8), skin);
    fill(image, box(x - 1, 13, 3, 3), '#f0c850');
    fill(image, box(x, 14, 1, 1), OUTLINE);
  }
  fill(image, box(5, 28, 4, 1), shade);
  // Раковина со спиралью.
  fill(image, shell, '#7a4f78');
  fill(image, (x, y) => shell(x, y) && !ellipse(25, 22.5, 12, 11)(x, y), '#573558');
  fill(image, (x, y) => {
    const distance = Math.hypot(x - 26, (y - 24) * 1.08);
    const turn = (Math.atan2(y - 24, x - 26) + Math.PI) / (Math.PI * 2);
    return distance < 10 && (distance + turn * 5) % 5 < 1.5;
  }, '#c893b4');
}

const FIGURES = [
  portrait('#b7c4a0', '#93a680', drawToad),
  // Фигура правее середины: слева под плашкой здоровья всплывает «-N», ему нужен ровный фон.
  portrait('#e3c795', '#c9a670', drawBoatman, 4),
  portrait('#a9b6c4', '#8494a8', drawOwl),
  portrait('#a8c4bc', '#7fa39c', drawCrab),
  portrait('#c6b8c4', '#9a8ca0', drawHeron),
  portrait('#b4c8ac', '#86a284', drawSnail),
];
const portraits = createImage(PORTRAIT_WIDTH * FIGURES.length, PORTRAIT_HEIGHT);
FIGURES.forEach((figure, index) => paste(portraits, figure, index * PORTRAIT_WIDTH, 0));

// --- кубики ---

// Места точек на грани: [столбец, строка], 0 — у левого/верхнего края, 2 — у правого/нижнего.
const PIPS = [
  [[1, 1]],
  [[2, 0], [0, 2]],
  [[2, 0], [1, 1], [0, 2]],
  [[0, 0], [2, 0], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
];
const GHOST_PIP = '#6d9c96';

/**
 * Лист граней: верхний ряд — кубики, нижний — тусклые точки для пустых слотов.
 * `offsets` — отступы трёх столбцов (и строк) точек, `corner` — срез углов.
 */
const WHITE_DIE = { body: '#ece3cc', light: '#fffbee', shade: '#b9ad94', pip: '#a8382f', pipTop: '#6e2226' };
const RED_DIE = { body: '#c43c3c', light: '#ec7468', shade: '#84262e', pip: '#fff0d8', pipTop: '#e8c8b0' };
const ORANGE_DIE = { body: '#ee9a2e', light: '#ffcc70', shade: '#b0601c', pip: '#4c2412', pipTop: '#34160c' };

/** Четыре ряда граней от 1 до 6: обычные, тусклые точки для пустых слотов, красные, оранжевые. */
function diceSheet({ size, pip, offsets, corner, shade }) {
  const sheetImage = createImage(size * PIPS.length, size * 4);

  const drawBody = (die, colors) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fromSide = Math.min(x, size - 1 - x);
        const fromTop = Math.min(y, size - 1 - y);
        if (fromSide + fromTop < corner) continue;
        const isEdge = fromSide === 0 || fromTop === 0 || fromSide + fromTop === corner;
        const isShaded = x >= size - 1 - shade || y >= size - 1 - shade;
        const body = isShaded ? colors.shade : x < 2 || y < 2 ? colors.light : colors.body;
        setPixel(die, x, y, isEdge ? OUTLINE : body);
      }
    }
  };
  const drawPips = (image, pips, color, topColor) => {
    for (const [column, row] of pips) {
      const left = offsets[column];
      const top = offsets[row];
      fill(image, box(left, top, pip, pip), color);
      fill(image, box(left, top, pip, 1), topColor);
    }
  };

  PIPS.forEach((pips, index) => {
    [WHITE_DIE, null, RED_DIE, ORANGE_DIE].forEach((colors, row) => {
      const face = createImage(size, size);
      if (colors) drawBody(face, colors);
      drawPips(face, pips, colors?.pip ?? GHOST_PIP, colors?.pipTop ?? GHOST_PIP);
      paste(sheetImage, face, index * size, row * size);
    });
  });
  return sheetImage;
}

const dice = diceSheet({ size: 16, pip: 2, offsets: [3, 7, 11], corner: 2, shade: 1 });
// Для слотов на картах: три таких помещаются в ширину карты.
const smallDice = diceSheet({ size: 14, pip: 2, offsets: [2, 6, 10], corner: 2, shade: 1 });

// --- значки: здоровье, атака, кубики ---

const { drawAscii } = asciiPainter({ k: OUTLINE, r: '#c8403c', p: '#f09080', s: '#a9bccb', u: '#f8ce60', d: '#7cc4ec' });

function icon(name, rows) {
  const image = createImage(rows[0].length, rows.length);
  drawAscii(image, name, rows);
  return image;
}

// Значок лежит под числом: вдвоём они помещаются в плашку 16×16.
const heart = icon('heart', ['.rr.rr.', 'rprrrrr', '.rrrrr.', '..rrr..', '...r...']);
const sword = icon('sword', ['...k.......', '...kkkkkkk.', 'kkkkssssssk', '...kkkkkkk.', '...k.......']);
const diceIcon = icon('diceIcon', ['kkkkk', 'ksssk', 'ksksk', 'ksssk', 'kkkkk']);

// Стрелки в слотах «не меньше» и «не больше»: цвет помогает различить их на ходу.
const slotArrows = createImage(10, 7);
paste(slotArrows, icon('arrowUp', ['..u..', '.uuu.', 'uuuuu', '..u..', '..u..', '..u..', '..u..']), 0, 0);
paste(slotArrows, icon('arrowDown', ['..d..', '..d..', '..d..', '..d..', 'ddddd', '.ddd.', '..d..']), 5, 0);

// --- монета: на ней фонарь паромщика ---

const COIN = 20;
const coin = createImage(COIN, COIN);
fill(coin, ellipse(9.5, 9.5, 9, 9), '#b07a2c');
fill(coin, ellipse(9.5, 9, 8.5, 8.5), '#f0c24e');
fill(coin, ellipse(9.5, 9.5, 6.8, 6.8), '#c8922f');
fill(coin, ellipse(9.5, 9.5, 6, 6), '#e4b042');
fill(coin, box(8, 4, 4, 1), '#7c5220');
fill(coin, box(7, 6, 6, 7), '#7c5220');
fill(coin, box(9, 7, 2, 5), '#fff0b0');
fill(coin, box(6, 13, 8, 1), '#7c5220');
fill(coin, box(4, 4, 2, 1), '#fff0b0');
fill(coin, box(3, 5, 1, 2), '#fff0b0');
outline(coin);

// --- фон: ночное болото и дощатый причал ---

const WIDTH = 320;
const HEIGHT = 240;
const WATER_TOP = 84;
const DOCK_TOP = 116;
const PLANK = 20;

const background = createImage(WIDTH, HEIGHT);

const SKY = ['#15203a', '#1a2b46', '#203852', '#28475c'];
fill(background, () => true, SKY[0]);
SKY.forEach((color, band) => {
  fill(background, (x, y) => {
    const level = y / (WATER_TOP / SKY.length) - band;
    // На стыке полос — шахматный переход.
    return level >= 0.2 || (level >= 0 && (x + y) % 2 === 0);
  }, color);
});
for (let i = 0; i < 40; i++) setPixel(background, Math.floor(noise(i, 3) * WIDTH), Math.floor(noise(i, 7) * 46), '#7f9bb0');

const MOON_X = 206;
const MOON_Y = 19;
fill(background, ellipse(MOON_X, MOON_Y, 18, 18), '#2f5064');
fill(background, ellipse(MOON_X, MOON_Y, 14, 14), '#e6e2be');
for (const [x, y, size] of [[-5, -5, 3], [5, 4, 4], [-3, 8, 2]]) fill(background, ellipse(MOON_X + x, MOON_Y + y, size, size), '#cbc8a4');

// Дальний лес: ели разной высоты.
for (let i = 0; i < 46; i++) {
  const cx = i * 7 + noise(i, 1) * 5;
  const height = 14 + noise(i, 2) * 22;
  fill(background, (x, y) => {
    const down = y - (WATER_TOP - height);
    return down >= 0 && y < WATER_TOP && Math.abs(x - cx) <= 1 + (down % 8) * 0.45 + down * 0.12;
  }, '#14293a');
}

fill(background, box(0, WATER_TOP, WIDTH, DOCK_TOP - WATER_TOP), '#1c3f4c');
for (let y = WATER_TOP + 2; y < DOCK_TOP; y += 3) {
  for (let x = 0; x < WIDTH; x += 12) {
    if (noise(x, y) > 0.6) fill(background, box(x + Math.floor(noise(y, x) * 8), y, 8, 1), '#2b5a64');
  }
  // Лунная дорожка.
  const width = 8 + Math.floor(noise(y, 5) * 16);
  fill(background, box(MOON_X - Math.floor(width / 2), y, width, 1), '#b9bf9c');
}

// Камыш у причала.
for (let i = 0; i < 60; i++) {
  const x = Math.floor(noise(i, 11) * WIDTH);
  if (x > 90 && x < 150 && i % 3 !== 0) continue;
  const height = 10 + Math.floor(noise(i, 12) * 22);
  fill(background, box(x, DOCK_TOP - height, 1, height), '#0f2630');
  if (i % 2 === 0) fill(background, box(x - 1, DOCK_TOP - height, 3, 6), '#3a2c2a');
}

fill(background, (x, y) => y >= DOCK_TOP, '#4a3a38');
for (let y = DOCK_TOP; y < HEIGHT; y++) {
  const plank = Math.floor((y - DOCK_TOP) / PLANK);
  const inPlank = (y - DOCK_TOP) % PLANK;
  const seam = 60 + Math.floor(noise(plank, 21) * 200);
  for (let x = 0; x < WIDTH; x++) {
    const grain = noise(Math.floor(x / 14) + plank * 31, y) > 0.86;
    if (grain) setPixel(background, x, y, '#42332f');
    if (inPlank === 0) setPixel(background, x, y, '#614c45');
    if (inPlank === PLANK - 1 || x === seam) setPixel(background, x, y, '#241c24');
    const isNail = (x === seam - 4 || x === seam + 4) && (inPlank === 5 || inPlank === 13);
    if (isNail) setPixel(background, x, y, '#1a1620');
  }
}

writePngs(ASSETS_DIR, {
  'backgrounds/marsh.png': background,
  'sprites/cards.png': cards,
  'sprites/portraits.png': portraits,
  'sprites/dice.png': dice,
  'sprites/smallDice.png': smallDice,
  'sprites/heart.png': heart,
  'sprites/sword.png': sword,
  'sprites/slotArrows.png': slotArrows,
  'sprites/diceIcon.png': diceIcon,
  'sprites/coin.png': coin,
});
