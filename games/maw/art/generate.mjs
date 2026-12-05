// Пиксель-арт спрайты игры из ASCII-рисунков. Запуск из корня репозитория:
//   node games/maw/art/generate.mjs
// Пишет PNG в games/maw/assets/sprites/. Порядок кадров в листах — как в resources.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, setPixel, writePngs } from '../../../tools/pixelart.mjs';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sprites');

const COLORS = {
  k: '#1a1420', // контур
  // герой
  h: '#6a3d8f', e: '#f4e9c8', s: '#c99a7a', c: '#3f5a8a', b: '#b3863c', f: '#5a3a2a',
  y: '#8a6a3a', l: '#ffd25a',
  // крыса
  g: '#7a6a5a', G: '#a8957f', r: '#e04040', w: '#f4e9c8',
  // оборотень: красная и синяя половины
  a: '#d05050', u: '#5a8de0',
  // громила
  o: '#5f8f42', O: '#8cc060', t: '#f4e9c8',
  // акула
  S: '#5a7a9a', B: '#a8c0d4',
  // ящер
  d: '#c06030', D: '#e8a060',
  // яблоко
  p: '#d03838', P: '#f08070', n: '#6a4020', L: '#5aa040',
  // сундук
  m: '#8a5a30', M: '#b07840', z: '#e0c060',
  // шипы
  i: '#9a9aa8', I: '#e8e8f0',
  // иконки
  R: '#e05a5a', U: '#5a8de0', V: '#c0d8ff', H: '#d83040', C: '#f2c14e', Y: '#fff0a0',
  // предметы: бомба и вихрь
  q: '#2e2e3a', Q: '#6a6a84', v: '#8ab0d0', j: '#e8f4ff',
  // зубы: слоновая кость и тень
  W: '#f4ecd6', X: '#c9bb98',
};

const HERO = [
  '....kkkk....',
  '...khhhhk...',
  '..khhhhhhk..',
  '.khkkkkkkhk.',
  '.khkessekhk.',
  '.khksssskhk.',
  '.khhkkkkhhk.',
  '..kcccccky..',
  '.kccccccky..',
  '.kcccccckyy.',
  '.kcbbbbbbkl.',
  '.kcccccckll.',
  'kccccccccck.',
  'kkkkkkkkkkk.',
  '..kfk..kfk..',
  '..kkk..kkk..',
];

/** Фигуры в клетках, 16×16. Порядок — FIGURE в resources.ts. */
const FIGURES = {
  rat: [
    '................',
    '................',
    '................',
    '................',
    '..........kk....',
    '.........kGGk...',
    '...kkkkkkGGrGk..',
    '..kggggggGGGGGk.',
    '.kgggggggggGwwk.',
    'kkgggggggggkkk..',
    'k.kggggggggk....',
    'k..kgggggggk....',
    '....kgk..kgk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  shifter: [
    '................',
    '................',
    '.....kkkkkk.....',
    '....kaaaauuk....',
    '...kaaaaauuuk...',
    '..kaaeaauueuuk..',
    '..kaaaaaauuuuk..',
    '..kaaakkkkuuuk..',
    '..kaaaaaauuuuk..',
    '..kaaaaaauuuuk..',
    '..kaaaaaauuuuk..',
    '..kaakaakuukuk..',
    '..kk.kk.kk.kk...',
    '................',
    '................',
    '................',
  ],
  brute: [
    '................',
    '....kkkkkkkk....',
    '...kooooooook...',
    '..kooeooooeook..',
    '..koooooooooook.',
    '..kootkkkkktok..',
    '.kkooooooooookk.',
    'kOOkooooooookOOk',
    'kOOkooooooookOOk',
    'kOOkoooOOoookOOk',
    '.kk.kooooook.kk.',
    '....kook..kook..',
    '....kkkk..kkkk..',
    '................',
    '................',
    '................',
  ],
  shark: [
    '................',
    '................',
    '................',
    '......k.........',
    '.....kk.........',
    '....kSk.........',
    '..kkkSSSkkkkk...',
    '.kSSSSSSSSSSSk.k',
    'kSSeSSSSSSSSSkkk',
    'kBBBBBBBSSSSSSk.',
    'kwkwkBBBBBBBSkkk',
    '.kkkkkkkkkkkkk.k',
    '................',
    '................',
    '................',
    '................',
  ],
  lizard: [
    '................',
    '.........kkkkk..',
    '........kdddedk.',
    '........kdddddk.',
    '........kddkkkk.',
    '...k....kdddk...',
    '...kk..kddddk...',
    '...kdkkkdddddkk.',
    '....kdddddddDk.k',
    '.....kddddddDDk.',
    '......kddddDDk..',
    '.......kdkkdk...',
    '.......kdk.kdk..',
    '.......kkk.kkk..',
    '................',
    '................',
  ],
  apple: [
    '................',
    '........k.......',
    '.......kn.kk....',
    '.......knkLk....',
    '....kkkknkkkk...',
    '...kpppppppppk..',
    '..kpPPppppppppk.',
    '..kpPpppppppppk.',
    '..kppppppppppppk',
    '..kpppppppppppk.',
    '..kpppppppppppk.',
    '...kpppppppppk..',
    '....kpppkpppk...',
    '.....kkk.kkk....',
    '................',
    '................',
  ],
  chest: [
    '................',
    '................',
    '................',
    '...kkkkkkkkkk...',
    '..kMMMMMMMMMMk..',
    '..kmmmmmmmmmmk..',
    '..kmmmmmmmmmmk..',
    '..kkkkkzzkkkkk..',
    '..kmmmmzzmmmmk..',
    '..kmmmmkkmmmmk..',
    '..kmmmmmmmmmmk..',
    '..kmmmmmmmmmmk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
  ],
  spikes: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...k....k....k..',
    '..kIk..kIk..kIk.',
    '..kIk..kIk..kIk.',
    '.kiIikkiIikkiIik',
    '.kiIikkiIikkiIik',
    'kkkkkkkkkkkkkkkk',
    '................',
    '................',
    '................',
    '................',
  ],
};

/** Предметы инвентаря 16×16; копьё и стрела смотрят вверх. Порядок — ITEM_ORDER в resources.ts. */
const ITEM_ICONS = {
  potion: [
    '................',
    '......knnk......',
    '......kkkk......',
    '.......kIk......',
    '.......kIk......',
    '......kIIIk.....',
    '.....kIpppIk....',
    '....kIpppppIk...',
    '....kppPppppk...',
    '....kpPpppppk...',
    '....kpppppppk...',
    '....kpppppppk...',
    '.....kpppppk....',
    '......kkkkk.....',
    '................',
    '................',
  ],
  spear: [
    '.......kk.......',
    '......kIIk......',
    '......kIIk......',
    '.....kIiiIk.....',
    '......kIik......',
    '.......kk.......',
    '......knnk......',
    '......knnk......',
    '......knnk......',
    '......knnk......',
    '......knnk......',
    '......knnk......',
    '.....kkMMkk.....',
    '......knnk......',
    '......knnk......',
    '.......kk.......',
  ],
  bomb: [
    '..........l.....',
    '.........lzl....',
    '..........n.....',
    '.........n......',
    '.......kkn......',
    '.....kkqqkk.....',
    '....kqqqqqqk....',
    '...kqQQqqqqqk...',
    '...kqQqqqqqqk...',
    '...kqqqqqqqqk...',
    '...kqqqqqqqqk...',
    '...kqqqqqqqqk...',
    '....kqqqqqqk....',
    '.....kkkkkk.....',
    '................',
    '................',
  ],
  whirlwind: [
    '................',
    '..kkkkkkkkkkkk..',
    '..kjjvvvvvvjjk..',
    '...kkvvvvvvkk...',
    '....kjjvvvjk....',
    '.....kkvvvkk....',
    '......kjvjk.....',
    '......kkvkk.....',
    '.......kvk......',
    '.......kjk......',
    '........kk......',
    '.........k......',
    '................',
    '................',
    '................',
    '................',
  ],
  arrow: [
    '.......k........',
    '......kIk.......',
    '.....kIIIk......',
    '....kIIIIIk.....',
    '....kkkIkkk.....',
    '......knk.......',
    '......knk.......',
    '......knk.......',
    '......knk.......',
    '......knk.......',
    '......knk.......',
    '.....kRnRk......',
    '....kRRnRRk.....',
    '....kRk.kRk.....',
    '....kk...kk.....',
    '................',
  ],
};

/** Дары комнаты улучшения 16×16: меч (физическая атака) и сфера (магия). Порядок — GIFT_ORDER. */
const GIFT_ICONS = {
  attack: [
    '.......kk.......',
    '......kIIk......',
    '......kIIk......',
    '......kIIk......',
    '......kIIk......',
    '......kIIk......',
    '......kIIk......',
    '......kIIk......',
    '......kIIk......',
    '...kkkkkkkkkk...',
    '...kRRRRRRRRk...',
    '...kkkknnkkkk...',
    '......knnk......',
    '......knnk......',
    '.....kRRRRk.....',
    '......kkkk......',
  ],
  magic: [
    '................',
    '.....kkkkkk.....',
    '....kUUUUUUk....',
    '...kUVVUUUUUk...',
    '..kUVVUUUUUUUk..',
    '..kUVUUUUUUUUk..',
    '..kUUUUUUUUUUk..',
    '..kUUUUUUUUUUk..',
    '..kUUUUUUUvUUk..',
    '..kUUUUUUvvvUk..',
    '...kUUUUUUvUk...',
    '....kUUUUUUk....',
    '.....kkkkkk.....',
    '................',
    '................',
    '................',
  ],
};

/**
 * Анимация крысы в покое, кадры 16×16: основная поза (как в figures.png), вдох — тело на пиксель
 * выше, хвост поднят, моргание. Порядок — RAT_IDLE_ORDER в resources.ts.
 */
const RAT_IDLE = {
  rest: FIGURES.rat,
  breathe: [
    '................',
    '................',
    '................',
    '..........kk....',
    '.........kGGk...',
    '...kkkkkkGGrGk..',
    '..kggggggGGGGGk.',
    '.kgggggggggGwwk.',
    'kkgggggggggkkk..',
    'k.kggggggggk....',
    'k..kgggggggk....',
    '....kgk..kgk....',
    '....kgk..kgk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  tail: [
    '................',
    '................',
    '................',
    '................',
    '..........kk....',
    '.k.......kGGk...',
    '.k.kkkkkkGGrGk..',
    '.kkggggggGGGGGk.',
    '.kgggggggggGwwk.',
    '.kgggggggggkkk..',
    '..kggggggggk....',
    '...kgggggggk....',
    '....kgk..kgk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  blink: [
    '................',
    '................',
    '................',
    '................',
    '..........kk....',
    '.........kGGk...',
    '...kkkkkkGGkGk..',
    '..kggggggGGGGGk.',
    '.kgggggggggGwwk.',
    'kkgggggggggkkk..',
    'k.kggggggggk....',
    'k..kgggggggk....',
    '....kgk..kgk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
};

/** Вся фигура на пиксель выше: парит. Верхняя строка должна быть пустой. */
function float(rows) {
  if (rows[0].includes('k')) throw new Error('float: верхняя строка не пуста');
  return [...rows.slice(1), '.'.repeat(rows[0].length)];
}

/**
 * Вдох: всё выше строки `legRow` (первая строка ног) поднимается на пиксель, ноги вытягиваются —
 * строка `legRow` повторяется. Верхняя строка должна быть пустой.
 */
function breathe(rows, legRow) {
  if (rows[0].includes('k')) throw new Error('breathe: верхняя строка не пуста');
  return [...rows.slice(1, legRow), rows[legRow], ...rows.slice(legRow)];
}

/** Моргание: цвет глаз `eye` заменяется на `closed`. */
function blinkEyes(rows, eye, closed) {
  return rows.map((row) => row.replaceAll(eye, closed));
}

/** Копия рисунка с заменёнными строками: { номер строки: новая строка }. */
function withRows(rows, changes) {
  return rows.map((row, index) => changes[index] ?? row);
}

/** Шипы в figures.png: столбцы каждого из трёх шипов, их остриё и строки, которые они занимают. */
const SPIKES = [
  { from: 1, to: 5, tip: 3 },
  { from: 6, to: 10, tip: 8 },
  { from: 11, to: 15, tip: 13 },
];
const SPIKE_TOP = 6;
const SPIKE_BOTTOM = 10;

/**
 * Шипы, где выдвинуты только шипы с номерами из `up`. Спрятанный шип — пустое место и тёмное
 * отверстие в основании под его остриём.
 */
function spikesWith(up) {
  return FIGURES.spikes.map((row, y) => {
    if (y < SPIKE_TOP || y > SPIKE_BOTTOM) return row;
    const chars = [...row];
    SPIKES.forEach((spike, index) => {
      if (up.includes(index)) return;
      for (let x = spike.from; x <= spike.to; x++) chars[x] = '.';
      if (y === SPIKE_BOTTOM) chars[spike.tip] = 'k';
    });
    return chars.join('');
  });
}

/**
 * Кадры фигур в покое: у каждой сначала основная поза (как в figures.png), дальше её движения.
 * Порядок кадров — IDLE_FRAMES в resources.ts. Крыса нарисована вручную (RAT_IDLE).
 */
const FIGURE_IDLE = {
  rat: RAT_IDLE,
  shifter: {
    rest: FIGURES.shifter,
    float: float(FIGURES.shifter),
    // Низ «плаща» колышется: зубцы сдвигаются на пиксель.
    wave: withRows(FIGURES.shifter, {
      11: '..kakaakaukuuk..',
      12: '..k.kk.kk.kk.k..',
    }),
    blink: blinkEyes(FIGURES.shifter, 'e', 'k'),
  },
  brute: {
    rest: FIGURES.brute,
    breathe: breathe(FIGURES.brute, 11),
    blink: blinkEyes(FIGURES.brute, 'e', 'o'),
  },
  shark: {
    rest: FIGURES.shark,
    float: float(FIGURES.shark),
    // Хвост поджат: кончик уходит вниз и внутрь.
    tail: withRows(FIGURES.shark, {
      7: '.kSSSSSSSSSSSk..',
      9: 'kBBBBBBBSSSSSSkk',
      10: 'kwkwkBBBBBBBSkk.',
      11: '.kkkkkkkkkkkkk..',
    }),
    blink: blinkEyes(FIGURES.shark, 'e', 'S'),
  },
  lizard: {
    rest: FIGURES.lizard,
    breathe: breathe(FIGURES.lizard, 11),
    // Хвост опущен и вытянут назад.
    tail: withRows(FIGURES.lizard, {
      5: '........kdddk...',
      6: '.kk....kddddk...',
      7: '.kdkkkkkdddddkk.',
    }),
    blink: blinkEyes(FIGURES.lizard, 'e', 'd'),
  },
  // Шипы выдвигаются по очереди слева направо; основная поза — все выдвинуты.
  spikes: {
    rest: FIGURES.spikes,
    hidden: spikesWith([]),
    one: spikesWith([0]),
    two: spikesWith([0, 1]),
  },
};

/** Иконки 7×7 для значков и панели. Порядок — ICON в resources.ts. */
const ICONS = {
  attack: [
    '....kkk',
    '...kRRk',
    '..kRRk.',
    'kkRRk..',
    '.kRk...',
    'kRkk...',
    'kk.....',
  ],
  magic: [
    '..kkk..',
    '.kUUUk.',
    'kUVUUUk',
    'kUUUUUk',
    'kUUUUUk',
    '.kUUUk.',
    '..kkk..',
  ],
  heart: [
    '.kk.kk.',
    'kHHkHHk',
    'kHHHHHk',
    'kHHHHHk',
    '.kHHHk.',
    '..kHk..',
    '...k...',
  ],
  brokenHeart: [
    '.kk.kk.',
    'kHHkHHk',
    'kHHkHHk',
    'kHkHHHk',
    '.kHkHk.',
    '..kkk..',
    '...k...',
  ],
  skull: [
    '.kkkkk.',
    'kIIIIIk',
    'kIkIkIk',
    'kIIIIIk',
    '.kIIIk.',
    '.kIkIk.',
    '..kkk..',
  ],
  coin: [
    '..kkk..',
    '.kCCCk.',
    'kCYCCCk',
    'kCYCCCk',
    'kCCCCCk',
    '.kCCCk.',
    '..kkk..',
  ],
  spikes: [
    '.......',
    '.k.k.k.',
    '.k.k.k.',
    'kIkIkIk',
    'kIkIkIk',
    'kkkkkkk',
    '.......',
  ],
  lock: [
    '..kkk..',
    '.kIkIk.',
    '.kk.kk.',
    'kzzzzzk',
    'kzzkzzk',
    'kzzkzzk',
    'kkkkkkk',
  ],
  apple: [
    '....nL.',
    '.kknkk.',
    'kpPpppk',
    'kpPpppk',
    'kpppppk',
    '.kpppk.',
    '..kkk..',
  ],
  chest: [
    '.......',
    '.kkkkk.',
    'kMMMMMk',
    'kkkzkkk',
    'kmmzmmk',
    'kmmmmmk',
    'kkkkkkk',
  ],
};

const { drawAscii, sheet } = asciiPainter(COLORS);

const TILE_WIDTH = 44;
const TILE_HEIGHT = 50;

/** Плитка пола: каменная кладка с рамкой и светлым верхним краем. */
function drawTile(image, left, colors) {
  let seed = 7;
  const random = () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return (seed >>> 16) / 65536;
  };
  for (let y = 0; y < TILE_HEIGHT; y++) {
    for (let x = 0; x < TILE_WIDTH; x++) {
      const isCorner = (x === 0 || x === TILE_WIDTH - 1) && (y === 0 || y === TILE_HEIGHT - 1);
      if (isCorner) continue;
      const course = Math.floor((y - 2) / 8);
      const offset = course % 2 === 0 ? 7 : 0;
      let color = colors.fill;
      if ((y - 2) % 8 === 0 || (x + offset) % 14 === 0) color = colors.mortar;
      else if (random() < 0.06) color = colors.speck;
      if (y === 1 || x === 1) color = colors.light;
      if (y === TILE_HEIGHT - 2 || x === TILE_WIDTH - 2) color = colors.dark;
      if (x === 0 || y === 0 || x === TILE_WIDTH - 1 || y === TILE_HEIGHT - 1) color = colors.edge;
      setPixel(image, left + x, y, color);
    }
  }
}

/** Плитки в ряд: свободная, посещённая и клетка героя — тёплая, освещённая, с золотистой рамкой. */
function tiles() {
  const image = createImage(TILE_WIDTH * 3, TILE_HEIGHT);
  drawTile(image, 0, {
    fill: '#2e2c33', mortar: '#252329', speck: '#3a3740',
    light: '#45414c', dark: '#1d1b20', edge: '#121015',
  });
  drawTile(image, TILE_WIDTH, {
    fill: '#17161a', mortar: '#131215', speck: '#1d1c21',
    light: '#222026', dark: '#0f0e11', edge: '#0a090c',
  });
  drawTile(image, TILE_WIDTH * 2, {
    fill: '#4a3f2c', mortar: '#3c3324', speck: '#5a4d36',
    light: '#e8c46a', dark: '#8a6a2c', edge: '#1a1410',
  });
  return image;
}

function hero() {
  const image = createImage(HERO[0].length, HERO.length);
  drawAscii(image, 'hero', HERO);
  return image;
}

const DOOR_WIDTH = 24;
const DOOR_HEIGHT = 32;
const ARCH_HEIGHT = 7;

/** Точка внутри проёма двери: прямоугольник с полукруглой аркой сверху. */
function insideDoorway(x, y) {
  if (y >= ARCH_HEIGHT) return true;
  const dx = (x - (DOOR_WIDTH - 1) / 2) / (DOOR_WIDTH / 2);
  const dy = (y - ARCH_HEIGHT) / ARCH_HEIGHT;
  return dx * dx + dy * dy <= 1;
}

function isDoorEdge(x, y) {
  if (!insideDoorway(x, y)) return false;
  return (
    x === 0 || x === DOOR_WIDTH - 1 || y === DOOR_HEIGHT - 1 ||
    !insideDoorway(x - 1, y) || !insideDoorway(x + 1, y) || !insideDoorway(x, y - 1)
  );
}

/** Двери 24×32 в ряд: закрытая (доски, железные полосы, ручка) и открытая (тёмный проём). */
function doors() {
  const image = createImage(DOOR_WIDTH * 2, DOOR_HEIGHT);
  for (let y = 0; y < DOOR_HEIGHT; y++) {
    for (let x = 0; x < DOOR_WIDTH; x++) {
      if (!insideDoorway(x, y)) continue;
      if (isDoorEdge(x, y)) {
        setPixel(image, x, y, COLORS.k);
        setPixel(image, DOOR_WIDTH + x, y, COLORS.k);
        continue;
      }
      // Закрытая: доски по 5 px, железные полосы, ручка справа.
      let closed = x % 5 === 0 ? '#5e3a1e' : x % 5 === 1 ? COLORS.M : COLORS.m;
      if (y === 11 || y === 12 || y === 24 || y === 25) closed = y % 2 === 1 ? '#7a7a88' : '#4a4a56';
      if ((x === 18 || x === 19) && (y === 18 || y === 19)) closed = COLORS.z;
      setPixel(image, x, y, closed);

      // Открытая: створка у левого края, дальше темнота, у порога — тёплый свет.
      let open = '#0b0a0e';
      if (x <= 3) open = x === 3 ? COLORS.k : COLORS.m;
      else if (y >= DOOR_HEIGHT - 4) open = y === DOOR_HEIGHT - 2 ? COLORS.l : '#a07a30';
      else if (y >= DOOR_HEIGHT - 8 && (x + y) % 3 === 0) open = '#3a2a14';
      setPixel(image, DOOR_WIDTH + x, y, open);
    }
  }
  return image;
}

const ALTAR_WIDTH = 68;
const ALTAR_HEIGHT = 104;
/** Поле вокруг алтаря под свечение. */
const GLOW = 4;
const ALTAR_ARCH = (ALTAR_WIDTH - GLOW * 2) / 2;

/** Точка внутри алтаря: прямоугольник с полукруглым верхом, с отступом `GLOW` со всех сторон. */
function insideAltar(x, y, grow = 0) {
  const left = GLOW - grow;
  const right = ALTAR_WIDTH - 1 - GLOW + grow;
  const top = GLOW - grow;
  const bottom = ALTAR_HEIGHT - 1 - GLOW + grow;
  if (x < left || x > right || y < top || y > bottom) return false;
  const archBottom = top + ALTAR_ARCH;
  if (y >= archBottom) return true;
  const dx = (x - (ALTAR_WIDTH - 1) / 2) / (ALTAR_ARCH + grow);
  const dy = (y - archBottom) / (ALTAR_ARCH + grow);
  return dx * dx + dy * dy <= 1;
}

/**
 * Алтарь: тёмная арка с цветной рамкой в 2 px. Светящийся — с яркой рамкой и ореолом вокруг:
 * смешивания цветов нет, поэтому ореол — шахматка пикселей.
 */
function drawAltar(image, left, colors, isLit) {
  for (let y = 0; y < ALTAR_HEIGHT; y++) {
    for (let x = 0; x < ALTAR_WIDTH; x++) {
      if (!insideAltar(x, y)) {
        if (isLit && insideAltar(x, y, 3) && (x + y) % 2 === 0) setPixel(image, left + x, y, colors.glow);
        continue;
      }
      let color = colors.fill;
      if (!insideAltar(x, y, -3)) color = isLit ? colors.lit : colors.border;
      if (!insideAltar(x, y, -1)) color = COLORS.k;
      setPixel(image, left + x, y, color);
    }
  }
}

/** Алтари в ряд: атака, магия, атака светится, магия светится. */
function altars() {
  const attack = { fill: '#3a1c1a', border: '#8a3a34', lit: '#e05a5a', glow: '#c8323c' };
  const magic = { fill: '#1a243a', border: '#34508a', lit: '#5a8de0', glow: '#3260c8' };
  const image = createImage(ALTAR_WIDTH * 4, ALTAR_HEIGHT);
  drawAltar(image, 0, attack, false);
  drawAltar(image, ALTAR_WIDTH, magic, false);
  drawAltar(image, ALTAR_WIDTH * 2, attack, true);
  drawAltar(image, ALTAR_WIDTH * 3, magic, true);
  return image;
}

/** Зуб во рту 8×12, коронкой вниз — как в верхней челюсти; для нижней его поворачивают на 180°. */
const SMALL_TOOTH = [
  '.kkkkkk.',
  'kWWWWWWk',
  'kWWWWWXk',
  'kWWWWWXk',
  'kWWWWWXk',
  'kWWWWWXk',
  'kWWWWWXk',
  'kWWWWWXk',
  'kWWWWXXk',
  '.kWWWXk.',
  '.kXXXXk.',
  '..kkkk..',
];

const BIG_TOOTH_WIDTH = 24;
const BIG_TOOTH_HEIGHT = 32;

/** Точка внутри большого зуба: прямоугольник, верх скруглён слабо, низ — сильно. */
function insideBigTooth(x, y) {
  const width = BIG_TOOTH_WIDTH - 2;
  const height = BIG_TOOTH_HEIGHT - 2;
  const left = 1;
  const top = 1;
  if (x < left || x >= left + width || y < top || y >= top + height) return false;
  const corner = (cx, cy, radius) => {
    const dx = x + 0.5 - cx;
    const dy = y + 0.5 - cy;
    return dx * dx + dy * dy <= radius * radius;
  };
  const topRadius = 3;
  const bottomRadius = 9;
  if (y < top + topRadius) {
    if (x < left + topRadius) return corner(left + topRadius, top + topRadius, topRadius);
    if (x >= left + width - topRadius) return corner(left + width - topRadius, top + topRadius, topRadius);
  }
  if (y >= top + height - bottomRadius) {
    if (x < left + bottomRadius) return corner(left + bottomRadius, top + height - bottomRadius, bottomRadius);
    if (x >= left + width - bottomRadius) {
      return corner(left + width - bottomRadius, top + height - bottomRadius, bottomRadius);
    }
  }
  return true;
}

/** Большой зуб для комнаты зубов: кость с тенью справа и снизу, блик слева вверху. */
function bigTooth() {
  const image = createImage(BIG_TOOTH_WIDTH, BIG_TOOTH_HEIGHT);
  for (let y = 0; y < BIG_TOOTH_HEIGHT; y++) {
    for (let x = 0; x < BIG_TOOTH_WIDTH; x++) {
      if (!insideBigTooth(x, y)) continue;
      const isEdge =
        !insideBigTooth(x - 1, y) || !insideBigTooth(x + 1, y) || !insideBigTooth(x, y - 1) || !insideBigTooth(x, y + 1);
      let color = COLORS.W;
      if (isEdge) color = COLORS.k;
      else if (!insideBigTooth(x + 3, y) || !insideBigTooth(x, y + 3)) color = COLORS.X;
      else if (x >= 4 && x <= 5 && y >= 4 && y <= 12) color = '#ffffff';
      setPixel(image, x, y, color);
    }
  }
  return image;
}

function smallTooth() {
  const image = createImage(SMALL_TOOTH[0].length, SMALL_TOOTH.length);
  drawAscii(image, 'smallTooth', SMALL_TOOTH);
  return image;
}

const outputs = {
  'hero.png': hero(),
  'tiles.png': tiles(),
  'figures.png': sheet(FIGURES, 16),
  'icons.png': sheet(ICONS, 7),
  'items.png': sheet(ITEM_ICONS, 16),
  'doors.png': doors(),
  'gifts.png': sheet(GIFT_ICONS, 16),
  'altars.png': altars(),
  ...Object.fromEntries(Object.entries(FIGURE_IDLE).map(([type, frames]) => [`${type}Idle.png`, sheet(frames, 16)])),
  'tooth.png': smallTooth(),
  'bigTooth.png': bigTooth(),
};
writePngs(OUT_DIR, outputs);
