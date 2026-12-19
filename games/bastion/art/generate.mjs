// Пиксель-арт bastion: пушка, вспышка у дула, летун, его снаряд, наземный монстр и взрыв.
// Запуск из корня репозитория:
//   node games/bastion/art/generate.mjs
// Пишет PNG в games/bastion/assets/. Порядок кадров — как в resources.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, recolor, setPixel, withRows, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const { drawAscii, sheet } = asciiPainter({
  k: '#1c1a2c', // контур
  s: '#5c667c', // сталь в тени
  S: '#98a4b8', // сталь
  w: '#dce4ec', // блик
  o: '#e08a3c', // корпус
  O: '#a4562c', // корпус в тени
  r: '#d63048', // ореол луча
  l: '#ff8860', // луч
  c: '#fff6d6', // сердцевина
  g: '#3f6f86', // тело летуна
  G: '#7fb4bf', // тело на свету
  v: '#8a3f5c', // крыло
  V: '#c46a78', // крыло на свету
  d: '#5a9a2a', // заряд: край
  y: '#b8f04a', // заряд, глаз летуна
  Y: '#f6ffd0', // заряд: сердцевина
  t: '#ffbe5a', // часы, цвет полосы таймера
});

// Ширина чётная: ось ствола проходит между двумя средними пикселями.
const CANNON = [
  '....kkkkkk....',
  '....kwSSsk....',
  '....kkkkkk....',
  '.....kwsk.....',
  '.....kwsk.....',
  '.....kwsk.....',
  '....kkwskk....',
  '...kowSSsOk...',
  '..koowSSsOOk..',
  '..koooooOOOk..',
  '..koooooOOOk..',
  '.kkkkkkkkkkkk.',
  'kSwSSSSSSSSssk',
  'kSkkSSkkSSkksk',
  'kssksssssskssk',
  '.kkkkkkkkkkkk.',
];

const FLASH = {
  small: [
    '............',
    '............',
    '....rrrr....',
    '...rllllr...',
    '..rllccllr..',
    '..rlcccclr..',
    '..rlcccclr..',
    '..rllccllr..',
    '...rllllr...',
    '....rrrr....',
    '............',
    '............',
  ],
  large: [
    '.....rr.....',
    '...rrrrrr...',
    '..rrllllrr..',
    '.rrllccllrr.',
    '.rllccccllr.',
    'rrlcccccclrr',
    'rrlcccccclrr',
    '.rllccccllr.',
    '.rrllccllrr.',
    '..rrllllrr..',
    '...rrrrrr...',
    '.....rr.....',
  ],
};

// Летун симметричен: рисуется левая половина, правая — её отражение.
const mirrored = (rows) => rows.map((row) => row + [...row].reverse().join(''));

const EMPTY_HALF = '............';
const FLYER_BODY = [
  ...Array(7).fill(EMPTY_HALF),
  '.........kkk',
  '........kgGG',
  '.......kgGGG',
  '.......kgGyy',
  '.......kgyyk',
  '.......kgyyk',
  '.......kggyy',
  '........kggg',
  '........kkgg',
  '........k.kk',
  ...Array(7).fill(EMPTY_HALF),
];
const WINGS_UP = mirrored(withRows(FLYER_BODY, {
  4: '.kk.........',
  5: '.kvkk.......',
  6: '.kvvVkk.....',
  7: '..kvvVVk.kkk',
  8: '..kvvvVVkgGG',
  9: '...kvvvkgGGG',
  10: '....kkvkgGyy',
  11: '......kkgyyk',
}));
const WINGS_DOWN = mirrored(withRows(FLYER_BODY, {
  9: '.....kkkgGGG',
  10: '...kkvVkgGyy',
  11: '..kvvVVkgyyk',
  12: '.kvvvVkkgyyk',
  13: '.kvvkk.kggyy',
  14: '.kkk....kggg',
}));
const HIT = { g: 'c', G: 'c', v: 'l', V: 'c', y: 'c' };
const FLYER = {
  up: WINGS_UP,
  down: WINGS_DOWN,
  upHit: recolor(WINGS_UP, HIT),
  downHit: recolor(WINGS_DOWN, HIT),
};

// Наземный монстр смотрит вправо; игра отражает его, когда он идёт влево.
const WALKER_BODY = [
  ...Array(7).fill('........................'),
  '......kkkkkk............',
  '....kkGGGGGGkk..........',
  '...kGGGgGGgGGGkkkkk.....',
  '..kGGgggGgggGGkGGGGk....',
  '.kGGgggggggggGkGGGGGk...',
  '.kGggggggggggGkGGyyGk.kk',
  'kGgggggggggggkgGGyyGkkwk',
  'kGgggggggggggkggGGGGkwwk',
  'kgggvvgggvvggkgggGGkwwk.',
  'kggvvvvgvvvvgkkggggkkk..',
  '.kggvvgggvvgggkkkkkk....',
  '.kkggggggggggkk.........',
  '..kkkkkkkkkkkk..........',
];
const WALKER_LEGS = [
  '..kggk....kggk..........',
  '..kggk....kggk..........',
  '.kggk......kggk.........',
  '.kkkk......kkkk.........',
];
const WALKER_LEGS_TOGETHER = [
  '...kggk..kggk...........',
  '...kggk..kggk...........',
  '....kggkkggk............',
  '....kkkkkkkk............',
];

/** Кадры монстра: два шага и замах (приподнялся на `rise` строк, глаз горит), затем они же под лучом. */
function walkerFrames(body, legs, legsTogether, rise) {
  const stepA = [...body, ...legs];
  const stepB = [...body, ...legsTogether];
  const windup = recolor([...body.slice(rise), ...Array(rise).fill(legs[0]), ...legs], { y: 'l' });
  return {
    stepA,
    stepB,
    windup,
    stepAHit: recolor(stepA, HIT),
    stepBHit: recolor(stepB, HIT),
    windupHit: recolor(windup, HIT),
  };
}

const WALKER = walkerFrames(WALKER_BODY, WALKER_LEGS, WALKER_LEGS_TOGETHER, 2);

// Заряд растёт от первого кадра к последнему; последний — сам снаряд.
const CHARGE = {
  small: [
    '........',
    '........',
    '...dd...',
    '..dyyd..',
    '..dyyd..',
    '...dd...',
    '........',
    '........',
  ],
  medium: [
    '........',
    '..dddd..',
    '.dyyyyd.',
    '.dyYYyd.',
    '.dyYYyd.',
    '.dyyyyd.',
    '..dddd..',
    '........',
  ],
  full: [
    '..dddd..',
    '.dyyyyd.',
    'dyyYYyyd',
    'dyYYYYyd',
    'dyYYYYyd',
    'dyyYYyyd',
    '.dyyyyd.',
    '..dddd..',
  ],
};

// --- дальний вид: вдвое мельче ---

const CANNON_FAR = [
  '...kk...',
  '...ws...',
  '...ws...',
  '..kwsk..',
  '.kooOOk.',
  '.koooOk.',
  'kSwSSssk',
  'kskSSksk',
];

const FLASH_FAR = {
  small: ['......', '..rr..', '.rccr.', '.rccr.', '..rr..', '......'],
  large: ['..rr..', '.rllr.', 'rlcclr', 'rlcclr', '.rllr.', '..rr..'],
};

const EMPTY_HALF_FAR = '......';
// Контур цветной: тёмный занял бы половину рисунка и слился с ночным небом.
const FLYER_BODY_FAR = [
  ...Array(3).fill(EMPTY_HALF_FAR),
  '....gg',
  '...gGG',
  '...gyk',
  '...gyk',
  '...ggy',
  '....gg',
  ...Array(3).fill(EMPTY_HALF_FAR),
];
const WINGS_UP_FAR = mirrored(withRows(FLYER_BODY_FAR, { 2: 'vv....', 3: 'vVv.gg', 4: '.vVvGG', 5: '..vgyk' }));
const WINGS_DOWN_FAR = mirrored(withRows(FLYER_BODY_FAR, { 4: '..vgGG', 5: '.vVgyk', 6: 'vVvgyk', 7: 'vv.ggy' }));
const FLYER_FAR = {
  up: WINGS_UP_FAR,
  down: WINGS_DOWN_FAR,
  upHit: recolor(WINGS_UP_FAR, HIT),
  downHit: recolor(WINGS_DOWN_FAR, HIT),
};

const WALKER_BODY_FAR = [
  ...Array(4).fill('............'),
  '..kkkk......',
  '.kGGGGkkk...',
  'kGgGgGkGGk..',
  'kggggggGyGkk',
  'kgvggvkgGGwk',
  '.kggggkkkkk.',
];
const WALKER_FAR = walkerFrames(
  WALKER_BODY_FAR,
  ['.kgk.kgk....', '.kk..kk.....'],
  ['..kgkgk.....', '..kk.kk.....'],
  1,
);

const CHARGE_FAR = {
  small: ['....', '.yy.', '.yy.', '....'],
  medium: ['.dd.', 'dyyd', 'dyyd', '.dd.'],
  full: ['dyyd', 'yYYy', 'yYYy', 'dyyd'],
};

const BURST_SIZE = 24;
// Кольцо взрыва по кадрам: внутренний и внешний радиус и цвет.
const BURST_RINGS = [
  { inner: 0, outer: 5, color: '#f6ffd0' },
  { inner: 2, outer: 8, color: '#b8f04a' },
  { inner: 6, outer: 10, color: '#b8f04a' },
  { inner: 9, outer: 11, color: '#5a9a2a' },
];

function drawBurst(scale) {
  const size = BURST_SIZE * scale;
  const image = createImage(size * BURST_RINGS.length, size);
  BURST_RINGS.forEach(({ inner, outer, color }, frame) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const distance = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / scale;
        if (distance >= inner && distance < outer) setPixel(image, frame * size + x, y, color);
      }
    }
  });
  return image;
}

// --- игрок ---

const PLAYER_BODY = [
  '................',
  '.....kkkkkk.....',
  '....kwSSSSSk....',
  '....kSkkkkkk....',
  '....kSkyyYyk....',
  '....kSkyyyyk....',
  '....kSSkkkkk....',
  '..kkkkooooOk....',
  '..ksSkoooOOkk...',
  '..ksSkooooOSk...',
  '..ksSkoooOOkk...',
  '..kkkkkkkkkk....',
];
const PLAYER = {
  flameA: [...PLAYER_BODY, '...lckskkksk....', '...l.kkk.kkk....', ...Array(2).fill(PLAYER_BODY[0])],
  flameB: [...PLAYER_BODY, '...clkskkksk....', '...llkkk.kkk....', '....l...........', PLAYER_BODY[0]],
};

// --- земля ---

const TILE_SIZE = 16;
// Породы от верхней к глубокой: основа, светлый и тёмный край, камни и их блики, корни.
const ROCKS = [
  { base: '#4a2e32', light: '#5e3c3c', dark: '#382228', stone: '#7a5450', shine: '#946a62', root: '#8a6044' },
  { base: '#2e3e4e', light: '#3e5264', dark: '#22303e', stone: '#58707e', shine: '#7890a0', root: '#6c8460' },
  { base: '#4c2446', light: '#64305a', dark: '#381a36', stone: '#844674', shine: '#a86494', root: '#a05a6a' },
  // Непробиваемый камень по краям шахты.
  { base: '#4c4c54', light: '#686872', dark: '#34343c', stone: '#7c7c86', shine: '#a0a0aa', root: '#74747e' },
];
// Виды земли, внутренность куба 14×14. Порядок — как DIRT_WEIGHTS в MineView.ts.
// Знак — цвет породы, '.' — просто земля.
const DIRT_SIGNS = { l: 'light', d: 'dark', s: 'stone', S: 'shine', r: 'root' };
const DIRT_KINDS = {
  plain: [
    '..............',
    '..dd..........',
    '.......l......',
    '..............',
    '..........dd..',
    '...l..........',
    '..............',
    '......dd......',
    '............l.',
    '..dd..........',
    '..............',
    '.........l....',
    '....dd........',
    '..............',
  ],
  lumps: [
    '..............',
    '.ll.......dd..',
    'llll.....dd...',
    '.ddd..........',
    '.......ll.....',
    '......llll....',
    '.......ddd....',
    '..............',
    '..ll.......ll.',
    '.llll.....lll.',
    '..ddd......dd.',
    '......dd......',
    '..............',
    '..............',
  ],
  pebbles: [
    '..............',
    '...ss.........',
    '...dd.....s...',
    '..........d...',
    '.s............',
    '.d.....ss.....',
    '.......dd.....',
    '............s.',
    '...s........d.',
    '...d..........',
    '.........ss...',
    '..ss.....dd...',
    '..dd..........',
    '..............',
  ],
  layers: [
    '..............',
    'dddd..........',
    '....ddddd.....',
    '.........ddddd',
    '..............',
    'llll..........',
    '....lllll.....',
    '.........lllll',
    '..............',
    'ddd...........',
    '...dddddd.....',
    '.........ddddd',
    '..............',
    '..............',
  ],
  gravel: [
    '.s..d..s...d..',
    '....s.....s...',
    '.d.....d......',
    '...s.....d..s.',
    '.......s......',
    '.s..d......d..',
    '......d..s....',
    '..s.........s.',
    '.....s..d.....',
    '.d.........s..',
    '...d..s.......',
    '........d..d..',
    '.s..s......s..',
    '......d..s....',
  ],
  boulder: [
    '..............',
    '.....ssss.....',
    '....sSSSss....',
    '...sSSSssss...',
    '..sSSsssssss..',
    '..sSssssssss..',
    '..ssssssssdd..',
    '..sssssssddd..',
    '...sssssddd...',
    '....dddddd....',
    '..............',
    '..s.......s...',
    '..d.......d...',
    '..............',
  ],
  roots: [
    '...r......r...',
    '...r......r...',
    '...rr.....r...',
    '....r....rr...',
    '....r....r....',
    '....rr...r....',
    '.....r..rr....',
    '.....r..r.r...',
    '....rr....r...',
    '....r.....rr..',
    '...r.......r..',
    '...r..........',
    '..............',
    '..............',
  ],
  fossil: [
    '..............',
    '..............',
    '....ssssss....',
    '...s......s...',
    '..s..ssss..s..',
    '..s.s....s.s..',
    '..s.s..s.s.s..',
    '..s.s.ss.s.s..',
    '..s..s...s.s..',
    '...s.....s.s..',
    '....sssss.s...',
    '.........s....',
    '..............',
    '..............',
  ],
};

// Яркость земли сверху вниз по листу: от кромки прохода вглубь, в темноту.
const DIRT_LIGHT = [1, 0.78, 0.55, 0.35, 0.18];
const DARKNESS = '#0a070e'; // как DARKNESS в palette.ts

function mix(from, to, t) {
  const channel = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
  const mixed = [1, 3, 5].map((at) => Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * t));
  return '#' + mixed.map((value) => value.toString(16).padStart(2, '0')).join('');
}

/**
 * Кубы земли: светлый верхний левый край, тёмный нижний правый, внутри —
 * рисунок. Столбцы листа — рисунки, строки — яркости первой породы, под ними
 * остальных.
 */
function drawDirt() {
  const kinds = Object.values(DIRT_KINDS);
  const image = createImage(TILE_SIZE * kinds.length, TILE_SIZE * DIRT_LIGHT.length * ROCKS.length);
  const last = TILE_SIZE - 1;
  const levels = ROCKS.flatMap((rock) => DIRT_LIGHT.map((light) => ({ rock, light })));
  levels.forEach(({ rock, light }, level) => {
    kinds.forEach((rows, kind) => {
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
          const shade = x === last || y === last ? 'dark' : x === 0 || y === 0 ? 'light' : 'base';
          const color = rock[DIRT_SIGNS[rows[y - 1]?.[x - 1]] ?? shade];
          setPixel(image, kind * TILE_SIZE + x, level * TILE_SIZE + y, mix(DARKNESS, color, light));
        }
      }
    });
  });
  return image;
}

// Жила темнеет слабее земли, чтобы её было видно и в глубине куба.
const ORE_LIGHT = [1, 0.9, 0.75, 0.6, 0.45];
const GOLD_COLORS = { k: '#5a3418', g: '#d8962c', G: '#f2c14e', w: '#fff0b0' };
const GOLD_ORE = [
  '................',
  '................',
  '...kkk..........',
  '..kGwgk....kk...',
  '..kGGgk...kGgk..',
  '...kgk....kggk..',
  '....k......kk...',
  '.......kkk......',
  '......kGwGk.....',
  '......kGGggk....',
  '...kk.kgGgk..k..',
  '..kGgk.kkk..kGk.',
  '..kggk......kgk.',
  '...kk........k..',
  '................',
  '................',
];
const GOLD = [
  '..kkkk..',
  '.kGwGgk.',
  'kGwGGggk',
  'kGGGgggk',
  'kgGggggk',
  '.kggggk.',
  '..kkkk..',
  '........',
];

// Блеск жилы: она светлеет в два шага, на втором — искра на крупном самородке.
const GOLD_GLINT_COLORS = [
  { k: '#8a5a24', g: '#f2c14e', G: '#ffe08a', w: '#ffffff' },
  { k: '#c08a3a', g: '#ffe08a', G: '#fff0b0', w: '#ffffff' },
];
const GLINT_SPARK = { x: 5, y: 4, length: 3 };

function drawGoldGlint() {
  const image = createImage(TILE_SIZE * GOLD_GLINT_COLORS.length, TILE_SIZE);
  GOLD_GLINT_COLORS.forEach((colors, frame) => {
    GOLD_ORE.forEach((row, y) => {
      [...row].forEach((char, x) => {
        if (char !== '.') setPixel(image, frame * TILE_SIZE + x, y, colors[char]);
      });
    });
  });
  const centerX = (GOLD_GLINT_COLORS.length - 1) * TILE_SIZE + GLINT_SPARK.x;
  for (let i = -GLINT_SPARK.length; i <= GLINT_SPARK.length; i++) {
    setPixel(image, centerX + i, GLINT_SPARK.y, '#ffffff');
    setPixel(image, centerX, GLINT_SPARK.y + i, '#ffffff');
  }
  return image;
}

// --- артефакт ---

const ARTIFACT_SIZE = 48;
const ARTIFACT_STONE = { light: '#a89cc4', base: '#776a98', dark: '#4e4468', outline: '#1c1a2c' };
/** Кольцо, ступица вокруг ядра и спицы между ними. */
const RING = { inner: 14, outer: 22.5 };
const HUB = { inner: 5, outer: 9 };
const SPOKE_HALF_WIDTH = 3;
/** Знаки на кольце: через сколько градусов и какого размера. */
const GLYPH_STEP = 45;
const GLYPH_RADIUS = 18;
const GLYPH_SIZE = 1.8;
/** Кадры: цвет знаков, есть ли ядро и насколько далеко от него расходится свет. */
const ARTIFACT_FRAMES = [
  { glyph: '#3a3450', core: { k: '#1c1a2c', c: '#3c5a66', C: '#56808a', w: '#7aa6ac' }, glow: 0 },
  { glyph: '#3a3450', core: null, glow: 0 },
  { glyph: '#38a89c', glow: 5 },
  { glyph: '#54ccb8', glow: 6.5 },
  { glyph: '#6ef0d6', glow: 8 },
  { glyph: '#c8fff0', glow: 9.5 },
];
const CORE_COLORS = { k: '#12403e', c: '#38a89c', C: '#6ef0d6', w: '#f0fffa' };
const CORE = [
  '...kk...',
  '..kCCk..',
  '.kCwwCk.',
  'kCwwCCck',
  'kCwCCcck',
  '.kCCcck.',
  '..kcck..',
  '...kk...',
];

/** Есть ли в точке камень артефакта; смещение — от его середины. */
function isArtifactStone(dx, dy) {
  const distance = Math.hypot(dx, dy);
  if (distance >= RING.inner && distance <= RING.outer) return true;
  if (distance >= HUB.inner && distance <= HUB.outer) return true;
  const isSpoke = Math.min(Math.abs(dx), Math.abs(dy)) < SPOKE_HALF_WIDTH;
  return isSpoke && distance > HUB.inner && distance < RING.outer;
}

function isArtifactGlyph(dx, dy) {
  for (let angle = 0; angle < 360; angle += GLYPH_STEP) {
    const radians = (angle * Math.PI) / 180;
    const x = Math.cos(radians) * GLYPH_RADIUS;
    const y = Math.sin(radians) * GLYPH_RADIUS;
    if (Math.abs(dx - x) + Math.abs(dy - y) < GLYPH_SIZE) return true;
  }
  return false;
}

/** Цвет камня: контур по краям, светлая грань слева сверху, тёмная справа снизу. */
function artifactStoneColor(dx, dy) {
  const isEdge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => !isArtifactStone(dx + x, dy + y));
  if (isEdge) return ARTIFACT_STONE.outline;
  if (!isArtifactStone(dx - 2, dy) || !isArtifactStone(dx, dy - 2)) return ARTIFACT_STONE.light;
  if (!isArtifactStone(dx + 2, dy) || !isArtifactStone(dx, dy + 2)) return ARTIFACT_STONE.dark;
  return ARTIFACT_STONE.base;
}

function drawArtifact() {
  const image = createImage(ARTIFACT_SIZE * ARTIFACT_FRAMES.length, ARTIFACT_SIZE);
  ARTIFACT_FRAMES.forEach(({ glyph, core = CORE_COLORS, glow }, frame) => {
    const left = frame * ARTIFACT_SIZE;
    for (let y = 0; y < ARTIFACT_SIZE; y++) {
      for (let x = 0; x < ARTIFACT_SIZE; x++) {
        const dx = x + 0.5 - ARTIFACT_SIZE / 2;
        const dy = y + 0.5 - ARTIFACT_SIZE / 2;
        const isLit = Math.hypot(dx, dy) < glow;
        if (isArtifactStone(dx, dy)) {
          const stone = isArtifactGlyph(dx, dy) ? glyph : artifactStoneColor(dx, dy);
          setPixel(image, left + x, y, isLit ? mix(stone, CORE_COLORS.C, 0.45) : stone);
        } else if (isLit) {
          setPixel(image, left + x, y, CORE_COLORS.k);
        } else if (Math.hypot(dx, dy) < HUB.inner) {
          setPixel(image, left + x, y, ARTIFACT_STONE.outline);
        }
      }
    }
    if (core) drawCore(image, left + (ARTIFACT_SIZE - CORE.length) / 2, (ARTIFACT_SIZE - CORE.length) / 2, core);
  });
  return image;
}

function drawCore(image, left, top, colors) {
  CORE.forEach((row, y) => {
    [...row].forEach((char, x) => {
      if (char !== '.') setPixel(image, left + x, top + y, colors[char]);
    });
  });
}

function drawCoreItem() {
  const image = createImage(CORE.length, CORE.length);
  drawCore(image, 0, 0, CORE_COLORS);
  return image;
}

// Обломки в земле над артефактом: по ним видно, что копать стоит.
const SHARD_COLORS = { k: '#1c1a2c', s: '#776a98', S: '#a89cc4', g: '#54ccb8' };
const SHARDS = [
  '................',
  '...kkkk.........',
  '..kSSsgk...kk...',
  '..kSgssk..kSsk..',
  '...kskk...ksgk..',
  '....k......kk...',
  '................',
  '.......kkk......',
  '......kSSsk.....',
  '.kk...kSgsk.....',
  'kSsk..ksgssk....',
  'ksgk...kkssk....',
  '.kk......kk..kk.',
  '............kSsk',
  '............kgsk',
  '.............kk.',
];

/** Лист кубов в нескольких яркостях: строки — яркости, как у земли. */
function drawLitTile(rows, colors) {
  const image = createImage(TILE_SIZE, TILE_SIZE * ORE_LIGHT.length);
  ORE_LIGHT.forEach((light, level) => {
    rows.forEach((row, y) => {
      [...row].forEach((char, x) => {
        if (char !== '.') setPixel(image, x, level * TILE_SIZE + y, mix(DARKNESS, colors[char], light));
      });
    });
  });
  return image;
}

// Цифра — стадия, с которой виден пиксель трещины.
const CRACKS = [
  '................',
  '..........2.....',
  '...3.....22..3..',
  '...33....2..33..',
  '....3...22..3...',
  '.....3..1..33...',
  '.....33.1.23....',
  '......3112......',
  '..22...11.......',
  '...2221.11..33..',
  '.....1...1333...',
  '....11...12.....',
  '...33.....22....',
  '..33.......2....',
  '..3........22...',
  '................',
];
const CRACK_STAGES = 3;

function drawCracks() {
  const image = createImage(TILE_SIZE * CRACK_STAGES, TILE_SIZE);
  for (let stage = 1; stage <= CRACK_STAGES; stage++) {
    CRACKS.forEach((row, y) => {
      [...row].forEach((char, x) => {
        if (char !== '.' && Number(char) <= stage) setPixel(image, (stage - 1) * TILE_SIZE + x, y, '#160e18');
      });
    });
  }
  return image;
}

// --- интерфейс ---

const HEART = [
  '.rr...rr.',
  'rllr.rrrr',
  'rlrrrrrrr',
  'rrrrrrrrr',
  '.rrrrrrr.',
  '..rrrrr..',
  '...rrr...',
  '....r....',
];

const CLOCK = [
  '..tttt..',
  '.tkwkkt.',
  'tkkwkkkt',
  'tkkwkkkt',
  'tkkwwwkt',
  'tkkkkkkt',
  '.tkkkkt.',
  '..tttt..',
];

// --- иконки улучшений ---

const ICON_SIZE = 24;
const UPGRADE_LEVELS = 3;
// Состояния сверху вниз: открыто, доступно, закрыто; цвета — как в palette.ts.
const STATUS_COLORS = ['#ffbe5a', '#dce4ec', '#5c5470'];

// Знак улучшения и шаг между его повторами.
const SPEED_SIGN = {
  step: 6,
  rows: [
    '###.....',
    '.###....',
    '..###...',
    '...###..',
    '....###.',
    '.....###',
    '.....###',
    '....###.',
    '...###..',
    '..###...',
    '.###....',
    '###.....',
  ],
};
const DAMAGE_SIGN = {
  step: 8,
  rows: [
    '...###',
    '...##.',
    '..###.',
    '..##..',
    '.###..',
    '.#####',
    '#####.',
    '..###.',
    '..##..',
    '.##...',
    '.##...',
    '.#....',
  ],
};

// Игрок на ранце, под ним пламя.
const PLAYER_SIGN = {
  step: 8,
  rows: [
    '.####.',
    '######',
    '##...#',
    '##...#',
    '.####.',
    '######',
    '######',
    '.####.',
    '......',
    '##..##',
    '##..##',
    '.#..#.',
  ],
};

// Бур остриём вниз.
const DIG_SIGN = {
  step: 8,
  rows: [
    '######',
    '######',
    '......',
    '#####.',
    '.#####',
    '......',
    '.###..',
    '..###.',
    '......',
    '..##..',
    '..##..',
    '..##..',
  ],
};

// Гаечный ключ.
const REPAIR_SIGN = {
  step: 0,
  rows: [
    '........###.',
    '.......###..',
    '.......##..#',
    '.......##.##',
    '.......#####',
    '......#####.',
    '.....####...',
    '....###.....',
    '...###......',
    '..###.......',
    '.###........',
    '.##.........',
  ],
};

/** Иконки улучшения: на каждой ступени столько знаков, какая она по счёту. */
function drawUpgradeIcons({ step, rows }, levels = UPGRADE_LEVELS) {
  const image = createImage(ICON_SIZE * levels, ICON_SIZE * STATUS_COLORS.length);
  STATUS_COLORS.forEach((color, statusRow) => {
    for (let level = 1; level <= levels; level++) {
      const width = rows[0].length + (level - 1) * step;
      const left = (level - 1) * ICON_SIZE + (ICON_SIZE - width) / 2;
      const top = statusRow * ICON_SIZE + (ICON_SIZE - rows.length) / 2;
      for (let sign = 0; sign < level; sign++) {
        rows.forEach((row, y) => {
          [...row].forEach((char, x) => {
            if (char === '#') setPixel(image, left + sign * step + x, top + y, color);
          });
        });
      }
    }
  });
  return image;
}

/** Самородок: своя палитра, те же буквы в общей заняты другим. */
function drawGold() {
  const image = createImage(GOLD[0].length, GOLD.length);
  asciiPainter(GOLD_COLORS).drawAscii(image, 'gold', GOLD);
  return image;
}

/** Картинка из одного рисунка. */
function drawSingle(name, rows) {
  const image = createImage(rows[0].length, rows.length);
  drawAscii(image, name, rows);
  return image;
}

writePngs(ASSETS_DIR, {
  'sprites/near/cannon.png': drawSingle('cannon', CANNON),
  'sprites/near/flash.png': sheet(FLASH, 12),
  'sprites/near/flyer.png': sheet(FLYER, 24),
  'sprites/near/walker.png': sheet(WALKER, 24),
  'sprites/near/charge.png': sheet(CHARGE, 8),
  'sprites/near/burst.png': drawBurst(1),
  'sprites/far/cannon.png': drawSingle('cannon', CANNON_FAR),
  'sprites/far/flash.png': sheet(FLASH_FAR, 6),
  'sprites/far/flyer.png': sheet(FLYER_FAR, 12),
  'sprites/far/walker.png': sheet(WALKER_FAR, 12),
  'sprites/far/charge.png': sheet(CHARGE_FAR, 4),
  'sprites/far/burst.png': drawBurst(0.5),
  'sprites/player.png': sheet(PLAYER, 16),
  'sprites/dirt.png': drawDirt(),
  'sprites/gold-ore.png': drawLitTile(GOLD_ORE, GOLD_COLORS),
  'sprites/gold-glint.png': drawGoldGlint(),
  'sprites/gold.png': drawGold(),
  'sprites/artifact.png': drawArtifact(),
  'sprites/artifact-shards.png': drawLitTile(SHARDS, SHARD_COLORS),
  'sprites/core.png': drawCoreItem(),
  'sprites/cracks.png': drawCracks(),
  'sprites/ui/heart.png': drawSingle('heart', HEART),
  'sprites/ui/clock.png': drawSingle('clock', CLOCK),
  'sprites/ui/speed.png': drawUpgradeIcons(SPEED_SIGN),
  'sprites/ui/damage.png': drawUpgradeIcons(DAMAGE_SIGN),
  'sprites/ui/player-speed.png': drawUpgradeIcons(PLAYER_SIGN),
  'sprites/ui/dig-speed.png': drawUpgradeIcons(DIG_SIGN),
  'sprites/ui/repair.png': drawUpgradeIcons(REPAIR_SIGN, 1),
});
