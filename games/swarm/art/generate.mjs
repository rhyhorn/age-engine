// Пиксель-арт swarm: картинки карт, значок стоимости, мех игрока, враги.
// Запуск из корня репозитория:
//   node games/swarm/art/generate.mjs
// Пишет PNG в games/swarm/assets/. Порядок кадров в листах — как в resources.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, recolor, withRows, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const COLORS = {
  c: '#78dcff', // движение
  C: '#e6f8ff', // центр движения
  w: '#f4f6ff', // корпус снаряда
  y: '#ffd25a', // полоса снаряда, значок стоимости
  o: '#ff8a30', // стабилизаторы и пламя
  r: '#c83c28', // хвост пламени
  // Тусклые — карта, на которую не хватает очков действия.
  d: '#4a5078',
  D: '#6a7098',
  // Мех.
  k: '#14202e', // контур
  b: '#3a7aa0', // корпус
  B: '#78dcff', // светлый корпус
  v: '#ffd25a', // огонь в соплах ранца
  V: '#8a6a24', // огонь притух
  g: '#5a6082', // пушки
  e: '#24405a', // пояс
  // Враг. Контур — свой, тёмно-красный.
  K: '#2a0c16',
  R: '#ff7a8a', // светлый край панциря
  s: '#dc465a', // панцирь
  l: '#b8344c', // лапы и усики
  W: '#fff4f0', // вспышка попадания
  E: '#ffe6a0', // глаза
  // Стрелок: панцирь фиолетовый, снизу ствол (цвет пушек меха `g`).
  p: '#a050dc',
  P: '#d79bff',
  q: '#8a46c0',
  // Карта повреждения: пробитая обшивка.
  m: '#7a8098',
  M: '#b4bacd',
  // Значок пересброса: как подпись кнопки — тусклый, а пока кнопку держат, светлый.
  n: '#6e76a0',
  N: '#dce2f5',
};

/** Каждый цвет картинки → тусклый: светлые части светлее, остальное темнее. */
const DIM = { c: 'd', C: 'D', w: 'D', y: 'D', o: 'd', r: 'd', m: 'd', M: 'D' };

const ART = {
  move: [
    '.......cc.......',
    '......cccc......',
    '.....cccccc.....',
    '.......cc.......',
    '.......cc.......',
    '..c....cc....c..',
    '.cc....cc....cc.',
    'cccccccCCccccccc',
    'cccccccCCccccccc',
    '.cc....cc....cc.',
    '..c....cc....c..',
    '.......cc.......',
    '.......cc.......',
    '.....cccccc.....',
    '......cccc......',
    '.......cc.......',
  ],
  fire: [
    '................',
    '.......ww.......',
    '......wwww......',
    '......wyyw......',
    '......wyyw......',
    '......wyyw......',
    '......wyyw......',
    '.....owyywo.....',
    '....oowyywoo....',
    '....o.wwww.o....',
    '......oyyo......',
    '......oyyo......',
    '.......oo.......',
    '.......oo.......',
    '......r..r......',
    '................',
  ],
  // Пуля вверх, над ней вспышка попадания и две пули в стороны.
  split: [
    '................',
    '.......yy.......',
    '......yooy......',
    '.....yowwoy.....',
    '.www.yowwoy.www.',
    'wwyyy.yooy.yyyww',
    '.www...yy...www.',
    '.......ww.......',
    '......wyyw......',
    '......wyyw......',
    '......wyyw......',
    '.....owyywo.....',
    '....oowyywoo....',
    '....o.wwww.o....',
    '......oyyo......',
    '.......oo.......',
  ],
  // Четыре стрелки по диагоналям из центра — как у MOVE, но наискосок; линии в 2 px.
  slant: [
    '................',
    '.ccccc....ccccc.',
    '.ccccc....ccccc.',
    '.cccc......cccc.',
    '.cc.cc....cc.cc.',
    '.cc..cc..cc..cc.',
    '......cCCc......',
    '.......CC.......',
    '.......CC.......',
    '......cCCc......',
    '.cc..cc..cc..cc.',
    '.cc.cc....cc.cc.',
    '.cccc......cccc.',
    '.ccccc....ccccc.',
    '.ccccc....ccccc.',
    '................',
  ],
  // Повреждение: пластина обшивки с заклёпками, трещина сверху донизу, искры.
  damage: [
    '................',
    '.MMMMMMkMMMMMMM.',
    '.MmmmmmkmmmmmmM.',
    '.MmkmmmmkmmmkmM.',
    '.MmmmmmmkmmommM.',
    '.MmmmmmkmmoyomM.',
    '.MmmmmkmmmmommM.',
    '.MmmmmkmmmmmmmM.',
    '.MmmmmmkmmmmmmM.',
    '.MmmymmmkmmmmmM.',
    '.MmomommmkmmmmM.',
    '.MmmmmmmmkmmmmM.',
    '.MmkmmmmkmmmkmM.',
    '.MmmmmmmkmmmmmM.',
    '.MMMMMMMkMMMMMM.',
    '................',
  ],
};

/** Значок стоимости — молния; на карте их столько, сколько стоит карта, до 5 в ряд. */
const BOLT = [
  '..yy',
  '.yy.',
  'yyyy',
  '.yy.',
  'yy..',
  'y...',
];

/**
 * Мех игрока, вид со спины — он смотрит вверх, на рой: стволы пушек на плечах торчат
 * вверх, затылок, ранец с двумя соплами, ноги.
 */
const MECH = [
  '................',
  '..kk........kk..',
  '.kgk........kgk.',
  '.kgk..kkkk..kgk.',
  '.kgk.kbBBbk.kgk.',
  '.kgkkkbbbbkkkgk.',
  '.kgkBBBBBBBBkgk.',
  '.kgkbkeeeekbkgk.',
  '.kkkbkevvekbkkk.',
  '..kkbkeeeekbkk..',
  '....kbbbbbbk....',
  '....kbk..kbk....',
  '....kbk..kbk....',
  '...kbbk..kbbk...',
  '...kkkk..kkkk...',
  '................',
];
/** Попадание по меху: белый силуэт на миг. */
const MECH_HIT = MECH.map((row) => row.replace(/[^.]/g, 'W'));

/** Строка пояса: в «выдохе» она пропадает. */
const MECH_WAIST_ROW = 10;

/**
 * Кадры покоя меха, порядок — как `MECH_IDLE_FRAMES` в resources.ts:
 * стоит; «выдох» — корпус оседает на пиксель на неподвижных ногах; огонь в соплах ранца
 * притух.
 */
const MECH_IDLE = {
  rest: MECH,
  breathe: ['................', ...MECH.slice(0, MECH_WAIST_ROW), ...MECH.slice(MECH_WAIST_ROW + 1)],
  vent: recolor(MECH, { v: 'V' }),
};

/**
 * Враг из роя — жук спереди: усики, панцирь, злые глаза, полоса на брюшке, лапы по бокам.
 * Лапы и усики светлее контура, иначе на тёмном поле их не видно. Низ — у края кадра.
 */
const BUG = [
  '................',
  '................',
  '................',
  '...l........l...',
  '....l......l....',
  '.....KKKKKK.....',
  '....KRRRRRRK....',
  '...KRssssssRK...',
  '..KRsEssssEsRK..',
  '..KRsEEssEEsRK..',
  '.lKRssssssssRKl.',
  'l.KRssssssssRK.l',
  'l.KRRRRRRRRRRK.l',
  '..KKRssssssRKK..',
  '.l..KRssssRK..l.',
  'l....KKKKKK....l',
];

/**
 * Кадры покоя врага, порядок — как `BUG_IDLE_FRAMES` в resources.ts: стоит; перебирает
 * лапами — передние вскинуты, задние поджаты; усики сведены; моргнул.
 */
const BUG_IDLE = {
  rest: BUG,
  legs: withRows(BUG, {
    10: 'llKRssssssssRKll',
    11: '..KRssssssssRK..',
    12: '..KRRRRRRRRRRK..',
    14: 'l...KRssssRK...l',
    15: '.l...KKKKKK...l.',
  }),
  antennae: withRows(BUG, {
    3: '....l......l....',
  }),
  blink: recolor(BUG, { E: 's' }),
};

/**
 * Гибель врага, порядок — как `BUG_DEATH_FRAMES` в resources.ts: белая вспышка силуэтом;
 * панцирь трескается посередине; куски разлетаются; последние искры по углам.
 */
const BUG_DEATH = {
  flash: BUG.map((row) => row.replace(/[^.]/g, 'W')),
  crack: [
    '................',
    '................',
    '..l..........l..',
    '...l........l...',
    '.....KK..KK.....',
    '....KRR..RRK....',
    '...KRss..ssRK...',
    '..KRsE....EsRK..',
    '................',
    '..KRss....ssRK..',
    '.lKRss....ssRKl.',
    '...KRs....sRK...',
    '....KR....RK....',
    '.....K....K.....',
    '................',
    '................',
  ],
  scatter: [
    '................',
    '.Rs..........sR.',
    '.ss..........ss.',
    '................',
    '.....R....R.....',
    '................',
    '..s....EE....s..',
    '.......EE.......',
    '..s..........s..',
    '................',
    '.....R....R.....',
    '................',
    '.ss..........ss.',
    '.Rs..........sR.',
    '................',
    '................',
  ],
  sparks: [
    'R..............R',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......E........',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    'R..............R',
    '................',
  ],
};

/** Жук → стрелок: панцирь, лапы и усики фиолетовые. */
const GUNNER_COLORS = { s: 'p', R: 'P', l: 'q' };
/** Низ стрелка: вместо брюшка ствол вниз — туда он стреляет. Лапы — как у жука в том же кадре. */
const GUNNER_BOTTOM = {
  13: '..KKPppppppPKK..',
  14: '.q...KggggK...q.',
  15: 'q.....KggK.....q',
};
const GUNNER_LEGS_BOTTOM = {
  ...GUNNER_BOTTOM,
  14: 'q....KggggK....q',
  15: '.q....KggK....q.',
};

/** Кадры покоя стрелка — те же, что у жука (`BUG_IDLE_FRAMES`), в его цветах и со стволом. */
const GUNNER_IDLE = Object.fromEntries(
  Object.entries(BUG_IDLE).map(([name, rows]) => [
    name,
    withRows(recolor(rows, GUNNER_COLORS), name === 'legs' ? GUNNER_LEGS_BOTTOM : GUNNER_BOTTOM),
  ]),
);

/** Гибель стрелка — как у жука, в его цветах. */
const GUNNER_DEATH = Object.fromEntries(
  Object.entries(BUG_DEATH).map(([name, rows]) => [name, recolor(rows, GUNNER_COLORS)]),
);

/**
 * Значок пересброса 15×15: две стрелки по кругу друг за другом, внутри место под цифру
 * 5×7 (столбцы 5–9, строки 4–10) — сколько пересбросов осталось. Рисунок переходит в себя при
 * повороте на 180°: у каждой дуги наконечник-уголок, между наконечником и хвостом другой дуги —
 * зазор.
 */
const REDRAW = [
  '.....nnnnn.....',
  '...nn.....nn..n',
  '..n.........nnn',
  '.n..........nnn',
  '.n.........nnnn',
  'n..............',
  'n..............',
  'n.............n',
  '..............n',
  '..............n',
  'nnnn.........n.',
  'nnn..........n.',
  'nnn.........n..',
  'n..nn.....nn...',
  '.....nnnnn.....',
];

/**
 * Значок конца хода 15×15 — песочные часы: в верхней колбе остаток песка, тонкая струйка,
 * внизу горка. `h` — песок: в обычном виде того же тусклого цвета, что рамка, пока кнопку
 * держат — золотой.
 */
const END_TURN = [
  '.nnnnnnnnnnnnn.',
  '..n.........n..',
  '..n.........n..',
  '...n.......n...',
  '....n.hhh.n....',
  '.....n.h.n.....',
  '......n.n......',
  '......nhn......',
  '......n.n......',
  '.....n.h.n.....',
  '....n..h..n....',
  '...n...h...n...',
  '..n..hhhhh..n..',
  '..n.hhhhhhh.n..',
  '.nnnnnnnnnnnnn.',
];

/**
 * Картинки врагов по видам — ключи как в `ENEMY_TYPES` (entities/enemyTypes.ts). Каждый вид даёт
 * `sprites/<вид>.png` (покой, кадры `BUG_IDLE`) и `sprites/<вид>Death.png` (гибель, кадры
 * `BUG_DEATH`); resources.ts загружает их по тем же ключам.
 */
const ENEMY_ART = {
  bug: { idle: BUG_IDLE, death: BUG_DEATH },
  gunner: { idle: GUNNER_IDLE, death: GUNNER_DEATH },
};

const { drawAscii, sheet } = asciiPainter(COLORS);

function enemySheets() {
  const sheets = {};
  for (const [kind, { idle, death }] of Object.entries(ENEMY_ART)) {
    sheets[`sprites/${kind}.png`] = sheet(idle, 16);
    sheets[`sprites/${kind}Death.png`] = sheet(death, 16);
  }
  return sheets;
}

function dim(rows) {
  return recolor(rows, DIM);
}

/** Лист кадров: сначала обычные, потом тусклые, в порядке ключей `ART`. */
function cardArt() {
  const frames = {};
  for (const [name, rows] of Object.entries(ART)) frames[name] = rows;
  for (const [name, rows] of Object.entries(ART)) frames[`${name}Dim`] = dim(rows);
  return sheet(frames, 16);
}

/** Молния и тусклая молния рядом. */
function bolts() {
  const width = BOLT[0].length;
  const image = createImage(width * 2, BOLT.length);
  drawAscii(image, 'bolt', BOLT, 0);
  drawAscii(image, 'boltDim', dim(BOLT), width);
  return image;
}

/** Значок пересброса: обычный и светлый — пока кнопку держат. */
function redrawIcons() {
  const size = REDRAW.length;
  const image = createImage(size * 2, size);
  drawAscii(image, 'redraw', REDRAW, 0);
  drawAscii(image, 'redrawHeld', recolor(REDRAW, { n: 'N' }), size);
  return image;
}

/** Песочные часы: обычные и светлые с золотым песком — пока кнопку держат. */
function endTurnIcons() {
  const size = END_TURN.length;
  const image = createImage(size * 2, size);
  drawAscii(image, 'endTurn', recolor(END_TURN, { h: 'n' }), 0);
  drawAscii(image, 'endTurnHeld', recolor(END_TURN, { n: 'N', h: 'y' }), size);
  return image;
}

writePngs(ASSETS_DIR, {
  'sprites/cards.png': cardArt(),
  'sprites/bolt.png': bolts(),
  'sprites/redraw.png': redrawIcons(),
  'sprites/endTurn.png': endTurnIcons(),
  'sprites/mech.png': sheet(MECH_IDLE, 16),
  ...enemySheets(),
  'sprites/mechHit.png': sheet({ hit: MECH_HIT }, 16),
});
