// Пиксель-арт satchel (символы и окружение — как в reels): символы барабанов, значок монеты, лодка Харона и берега карты.
// Запуск из корня репозитория:
//   node games/satchel/art/generate.mjs
// Пишет PNG в games/satchel/assets/. Символы — листы кадров, порядок — как в entities/symbols/symbolSprites.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, setPixel, writePngs } from '../../../tools/pixelart.mjs';

const ASSETS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');

const OUTLINE = '#0c0a14';
const COIN_DARK = '#4e4434';
const COIN_SHADE = '#857450';
const COIN = '#b9a873';
const COIN_LIGHT = '#dfd3a4';
const COIN_SHINE = '#fffbe4';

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
 * Обол: толстая потемневшая монета с черепом. `glint` — где сейчас блик: сумма x + y его
 * диагонали; без него монета спокойна.
 */
function obol(glint = null) {
  const image = createImage(30, 32);
  const cx = 14.5;
  const cy = 14.5;
  disc(image, cx, cy + 2, 14.6, OUTLINE);
  disc(image, cx, cy, 14.6, OUTLINE);
  disc(image, cx, cy + 2, 13.3, COIN_DARK);
  disc(image, cx, cy, 13.3, COIN);
  disc(image, cx, cy, 10.6, COIN_DARK);
  disc(image, cx + 0.5, cy + 0.5, 9.8, COIN_SHADE);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const distance = Math.hypot(x - cx, y - cy);
      if (distance > 11 && distance <= 13.3 && x + y < 22) setPixel(image, x, y, COIN_LIGHT);
    }
  }
  drawAscii(image, 'obol skull', [
    '...llll...',
    '.llllllgg.',
    'llllllgggg',
    'lloollooog',
    'looollooog',
    'lloollooog',
    '.lllooggg.',
    '..lllggg..',
    '..lolgog..',
    '..lolgog..',
    '...ll.g...',
  ], 10, 9);
  if (glint !== null) {
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const distance = Math.hypot(x - cx, y - cy);
        if (Math.abs(x + y - glint) <= 2 && distance <= 13.3) setPixel(image, x, y, distance > 11 ? COIN_SHINE : COIN_LIGHT);
      }
    }
  }
  return image;
}

const { drawAscii } = asciiPainter({ o: OUTLINE, d: COIN_SHADE, g: COIN, l: COIN_LIGHT, w: COIN_SHINE });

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

/** Мотылёк сверху, головой вверх. `fold` — насколько сложены крылья: 0 раскрыты, 1 почти сложены. */
function moth(fold = 0) {
  const image = createImage(34, 30);
  const center = 16.5;
  const spread = 1 - fold * 0.55;
  for (const side of [-1, 1]) {
    const wing = (offset, y, rx, ry, color) => fill(image, ellipse(center + side * offset * spread, y, rx * spread, ry), color);
    // Нижнее крыло под верхним; контур — тот же эллипс побольше.
    wing(6.5, 20, 6.9, 7.1, OUTLINE);
    wing(6.5, 20, 5.7, 5.9, '#7d7598');
    wing(6.5, 21, 3.4, 3.4, '#a49cbc');
    wing(9, 11, 7.6, 7.6, OUTLINE);
    wing(9, 11, 6.4, 6.4, '#b9b1cf');
    wing(9.6, 9.6, 4.8, 4, '#ddd6ea');
    // Глазки на крыльях.
    wing(9.6, 11.5, 3, 2.8, '#3e3654');
    wing(9.6, 11.5, 1.7, 1.6, '#88e8b4');
    for (let step = 0; step < 5; step++) {
      setPixel(image, Math.round(center + side * (1.5 + step * 0.9)), 7 - step, step === 4 ? '#ddd6ea' : '#a49cbc');
    }
  }
  outlinedEllipse(image, [center, 17, 2.1, 8], '#5e5474');
  fill(image, (x, y) => Math.abs(x - center) <= 2 && y >= 15 && y <= 24 && y % 3 === 0, '#a49cbc');
  outlinedEllipse(image, [center, 9.5, 2.4, 2.6], '#ddd6ea');
  setPixel(image, 15, 8, '#88e8b4');
  setPixel(image, 18, 8, '#88e8b4');
  return image;
}

/** Бледная лилия с того света: острые лепестки, внутри холодный огонь. `sway` — сдвиг головки, в пикселях. */
function lily(sway = 0) {
  const image = createImage(30, 34);
  const cx = 14.5 + sway;
  const cy = 12;
  fill(image, (x, y) => x >= 12 && x <= 17 && y >= 18 && y <= 33, OUTLINE);
  outlinedEllipse(image, [8.5, 28.5 - sway, 4.8, 2], '#34584e');
  outlinedEllipse(image, [20.5, 26.5 + sway, 4.8, 2], '#34584e');
  fill(image, (x, y) => x >= 13 && x <= 16 && y >= 18 && y <= 32, '#34584e');
  fill(image, (x, y) => x >= 13 && x <= 14 && y >= 18 && y <= 32, '#5a8c78');

  const petal = (angle, length, width) => (x, y) => {
    const along = (x - cx) * Math.cos(angle) + (y - cy) * Math.sin(angle);
    const across = Math.abs(-(x - cx) * Math.sin(angle) + (y - cy) * Math.cos(angle));
    // Шире всего посередине, на конце — остриё.
    return along >= 0 && along <= length && across <= width * Math.sin(Math.PI * Math.min(1, 0.15 + (along / length) * 0.85));
  };
  const angles = Array.from({ length: 6 }, (_, index) => (index * Math.PI) / 3 + Math.PI / 6);
  for (const angle of angles) fill(image, petal(angle, 13.4, 5), OUTLINE);
  for (const angle of angles) {
    fill(image, petal(angle, 12, 3.8), '#8fb0b2');
    fill(image, petal(angle - 0.08, 10.5, 2.2), '#e2f2ea');
  }
  outlinedEllipse(image, [cx, cy, 2.6, 2.6], '#3c9c7c');
  fill(image, ellipse(cx, cy, 1.5, 1.5), '#a0ffc4');
  return image;
}

const POLE = '#8a7a66';
const { drawAscii: drawMapArt } = asciiPainter({
  o: '#0a0810',
  k: '#5e5874', K: '#3e3a54', v: '#12101a', e: '#a0ffc4', b: '#dcd6ba',
  g: '#cdeee2', G: '#84b8ac',
  w: '#54404a', W: '#362a36', l: '#7c6266',
  t: '#6c6672', T: '#4a4654',
  s: '#84889a', S: '#5a5e70', d: '#3a3c4c',
  i: '#3c3846',
  f: '#88e8b4', F: '#e4fff0',
});

/**
 * Харон в капюшоне стоит на корме и толкается шестом, перед ним сидит душа. Нос — справа, на
 * нём холодный огонёк. `pole` — на сколько пикселей нижний конец шеста отстал от руки.
 */
function boat(pole) {
  const image = createImage(36, 32);
  drawMapArt(image, 'soul', [
    '..gggg..',
    '.gggggg.',
    '.gggvgv.',
    '.ggggGg.',
    '..gggG..',
    '.ggggGG.',
    'gggggGGg',
    'gggggGGg',
    '.ggggGG.',
    '.gggGGG.',
    '.gggGGG.',
  ], 19, 13);
  drawMapArt(image, 'charon', [
    '....ooo....',
    '...okkko...',
    '..okkkkko..',
    '.okkkvvvo..',
    '.okkvvvvo..',
    '.okkvevevo.',
    '.okkvvvvo..',
    '.okkkvvo...',
    '.oKkkkkko..',
    'oKkkkkkkko.',
    'oKkkKKkkkbb',
    'oKkkkKKkkbb',
    'oKkkkkkkoo.',
    'oKkkkkko...',
    'oKkkKkko...',
    'oKkkKkko...',
    'oKkkKkkko..',
    'oKkKkkkko..',
    'oKkKkkkko..',
    'oKkKkkkKo..',
    'oKKKkkKKo..',
  ], 5, 3);
  drawMapArt(image, 'hull', [
    '.............................oo.',
    'oo..........................olwo',
    'olo.........................olwo',
    'olloooooooooooooooooooooooooolo.',
    '.owlllllllllllllllllllllllllwo..',
    '.owwwwwwwwwwwwwwwwwwwwwwwwwwo...',
    '..oWWWWWWWWWWWWWWWWWWWWWWWWo....',
    '...ooooooooooooooooooooooo......',
  ], 2, 20);
  drawMapArt(image, 'light', ['.f.', 'fFf', '.f.'], 31, 17);
  // Шест: от верхнего конца над рукой до воды за бортом.
  const top = [16, 0];
  const bottom = [16 - pole, 31];
  for (let y = top[1]; y <= bottom[1]; y++) {
    const x = Math.round(top[0] + ((bottom[0] - top[0]) * (y - top[1])) / (bottom[1] - top[1]));
    setPixel(image, x, y, POLE);
  }
  return image;
}

function picture(name, rows) {
  const image = createImage(rows[0].length, rows.length);
  drawMapArt(image, name, rows);
  return image;
}

const deadTree = () => picture('dead tree', [
  '.t.....t.....',
  '.t..t..t..t..',
  '..t.t.t...t..',
  '..tt..t..t...',
  't..tt.t.tt.t.',
  '.t..ttttt..t.',
  '..tt.tTt.tt..',
  '...tttTttt...',
  '.....tTt.....',
  '.....tT......',
  '.....tT......',
  '.....tTT.....',
  '....ttTT.....',
  '...tt.TTT....',
]);

const deadSapling = () => picture('dead sapling', [
  '..t...t',
  't.t..t.',
  '.tt.t..',
  '..ttt.t',
  '...tTt.',
  '...tT..',
  '...tT..',
  '...tT..',
  '..ttTT.',
]);

const gravestone = () => picture('gravestone', [
  '..sss...',
  '.sssSS..',
  '.sdddS..',
  '.ssdSS..',
  '.ssdSS..',
  '.sssSS..',
  '.sssSS..',
  'TTTTTTTT',
]);

const cross = () => picture('cross', [
  '...s...',
  '...sS..',
  '.sssSs.',
  '.SSsSS.',
  '...sS..',
  '...sS..',
  '...sS..',
  '..sSS..',
  '.TTTTT.',
]);

const skull = () => picture('skull', [
  '.ssss.',
  'ssssss',
  'svsvsS',
  'ssssS.',
  '.svsS.',
]);

/** Фонарь у причала: горит холодным огнём у точек, куда можно плыть. */
const lantern = (lit) => picture('lantern', [
  '...i...',
  '..iii..',
  '.iiiii.',
  '.ixxxi.',
  '.ixcxi.',
  '.ixxxi.',
  '.iiiii.',
  '...i...',
  '...i...',
  '...i...',
  '...i...',
  '...i...',
  '..iii..',
].map((row) => row.replaceAll('x', lit ? 'f' : 'o').replaceAll('c', lit ? 'F' : 'o')));

/** Врата на тот свет — финал: каменная арка со свечением внутри. */
function gate() {
  const image = createImage(34, 36);
  const arch = (radius, color) =>
    fill(image, (x, y) => (y < 17 ? (x - 16.5) ** 2 + (y - 17) ** 2 <= radius ** 2 : Math.abs(x - 16.5) <= radius), color);
  arch(16.6, '#0a0810');
  arch(15.6, '#5a5e70');
  arch(11, '#0a0810');
  arch(10, '#1c5a50');
  arch(7.5, '#3c9c7c');
  arch(4.5, '#88e8b4');
  arch(2, '#e4fff0');
  // Швы между камнями.
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const distance = y < 17 ? Math.hypot(x - 16.5, y - 17) : Math.abs(x - 16.5);
      if (distance <= 11 || distance > 15.6) continue;
      const angle = Math.atan2(17 - y, x - 16.5);
      const isSeam = y < 17 ? Math.abs(Math.sin(angle * 4.5)) < 0.13 : y % 6 === 4;
      if (isSeam) setPixel(image, x, y, '#3a3c4c');
      else if (distance > 14) setPixel(image, x, y, '#84889a');
    }
  }
  // Череп на замке арки.
  drawMapArt(image, 'keystone', ['.bbbb.', 'bbbbbb', 'bvbbvb', '.bbbb.', '.bvvb.'], 14, 2);
  return image;
}

/**
 * Клок тумана: смешивания цветов в движке нет, поэтому он из редких штрихов, к краям реже.
 * `seed` меняет рисунок.
 */
function mist(seed) {
  const image = createImage(56, 9);
  for (let y = 0; y < image.height; y++) {
    const half = 27 * Math.sqrt(1 - ((y - 4) / 5) ** 2);
    for (let x = 0; x < image.width; x++) {
      const inside = Math.abs(x - 27.5) < half;
      const isStroke = (x + y * 11 + seed * 5) % 8 < (Math.abs(x - 27.5) < half * 0.6 ? 5 : 2);
      if (inside && y % 2 === 0 && isStroke) setPixel(image, x, y, y % 4 === 0 ? '#5c7c7a' : '#48646a');
    }
  }
  return image;
}

const DIGGER = asciiPainter({
  o: OUTLINE, h: '#3e3c52', H: '#6a6882', g: '#3c9c7c', G: '#2a6e5a', b: '#dcd6ba', B: '#a09878', w: '#88e8b4',
  c: '#5c5a74', C: '#7e7c98', d: '#403e54', p: '#8a6a48', P: '#5e4632', s: '#a8b0c0', S: '#6c7486', l: '#dfe6ee',
});

/** Могильщик: скелет в шляпе и пальто. `lift` — насколько поднята лопата, `nod` — наклон шляпы, в пикселях. */
function digger(lift = 0, nod = 0) {
  const image = createImage(30, 34);
  const body = [
    '......oooooooo......',
    '.....ohhhhhhhho.....',
    '.....oHhhhhhhho.....',
    '.....oHhhhhhhho.....',
    '.....ogggggggGo.....',
    '.oooooHhhhhhhhooooo.',
    'oHHHHHHHhhhhhhhhhhho',
    '.oooooooooooooooooo.',
    '....oBBBBBBBBBBo....',
    '....obwwbbbbwwbo....',
    '....obwobbbbwobo....',
    '....obbbboobbbBo....',
    '.....obbbbbbbBo.....',
    '.....oboboobobo.....',
    '....oobbbbbbbBoo....',
    '..oocCoBBBBBBoccoo..',
    '.occcCCoooooocccccco',
    '.ocCccCCcooccccccdco',
    'occCcccCcoocccccddco',
    'occCcccccoocccccddco',
    'occCcccccoocccccddco',
    'occcoccccoocccccoddo',
    'obbbocccgoocccccobbb',
    'obbboccccoocccccobbb',
    '.oooocccgoocccccoooo',
    '....occccooccccdo...',
    '....ocCcgooccccdo...',
    '....ocCccooccccdo...',
    '....ocCccooccccdo...',
    '....oooooooooooo....',
    '....oddddoodddddo...',
    '....oooooooooooo....',
  ];
  const HEAD_ROWS = 14;
  DIGGER.drawAscii(image, 'digger body', body.slice(HEAD_ROWS), 0, 2 + HEAD_ROWS);
  DIGGER.drawAscii(image, 'digger head', body.slice(0, HEAD_ROWS), 0, 2 + nod);
  DIGGER.drawAscii(image, 'digger shovel', [
    '..ooooo..',
    '..opppo..',
    '..ooooo..',
    ...Array(15).fill('...opPo..').map((row) => row.slice(0, 9)),
    '.ooooooo.',
    'osllsssSo',
    'oslsssSSo',
    'oslsssSSo',
    'oslsssSSo',
    '.osssSSo.',
    '..osSSo..',
    '...ooo...',
  ], 19, 8 - lift);
  // Рука поверх черенка.
  DIGGER.drawAscii(image, 'digger hand', ['oooo', 'bbbo', 'bBbo', 'oooo'], 21, 20 - lift);
  return image;
}

const COLUMN_WIDTH = 30;
const COLUMN_HEIGHT = 146;

/** Каменная колонна сбоку от автомата: чаша, череп в нише, ствол с желобками и трещиной. */
function column() {
  const image = createImage(COLUMN_WIDTH, COLUMN_HEIGHT);
  const block = (left, top, width, height, color) =>
    fill(image, (x, y) => x >= left && x < left + width && y >= top && y < top + height, color);
  /** Плита с контуром, светлым верхом и тёмным низом. */
  const slab = (inset, top, height) => {
    const width = COLUMN_WIDTH - inset * 2;
    block(inset, top, width, height, OUTLINE);
    block(inset + 1, top + 1, width - 2, height - 2, '#4a4c5c');
    block(inset + 1, top + 1, width - 2, 1, '#74788a');
    block(inset + 1, top + height - 2, width - 2, 1, '#32333f');
  };
  slab(6, 0, 6);
  slab(9, 5, 5);
  slab(2, 9, 8);
  slab(4, 16, 22);
  slab(6, 37, COLUMN_HEIGHT - 53);
  slab(4, COLUMN_HEIGHT - 17, 8);
  slab(1, COLUMN_HEIGHT - 10, 10);
  block(8, 19, 14, 16, '#14121c');
  drawMapArt(image, 'column skull', [
    '..bbbbbb..',
    '.bbbbbbbb.',
    'bbbbbbbbbb',
    'bvvvbbvvvb',
    'bvevbbvevb',
    'bvvvbbvvvb',
    '.bbbvvbbb.',
    '..bbbbbb..',
    '..bvbvbb..',
    '..bvbvbb..',
  ], 10, 23);
  for (const x of [10, 15, 20]) {
    block(x - 1, 41, 1, COLUMN_HEIGHT - 61, '#5e6072');
    block(x, 41, 2, COLUMN_HEIGHT - 61, '#2a2a36');
  }
  for (const [x, y] of [[8, 70], [9, 71], [9, 72], [10, 73], [11, 74], [12, 74], [13, 75], [13, 76], [14, 77], [12, 78]]) {
    setPixel(image, x, y, OUTLINE);
  }
  return image;
}

/** Холодный огонь в чаше колонны. `lean` — куда клонится язык, `height` — его высота. */
function flame(lean, height) {
  const image = createImage(16, 16);
  const tongue = (scale, color) =>
    fill(image, (x, y) => {
      const up = (15 - y) / (height * scale);
      if (up < 0 || up > 1) return false;
      const middle = 7.5 + lean * up * up;
      return Math.abs(x - middle) <= 5.5 * scale * Math.sin(Math.PI * Math.min(1, 0.3 + up * 0.7));
    }, color);
  tongue(1, '#1c5a50');
  tongue(0.78, '#3c9c7c');
  tongue(0.55, '#88e8b4');
  tongue(0.3, '#e4fff0');
  return image;
}

/** Сдвиг барабана: столбец клеток и стрелка вверх-вниз. Цвета: рамка со света и из тени, символы, стрелка. */
function shift(light, dark, symbol, arrow) {
  const image = createImage(13, 14);
  asciiPainter({ s: light, S: dark, d: '#1c1e2a', b: symbol, g: arrow }).drawAscii(image, 'shift', [
    'sssssss...g..',
    'sdddddS..ggg.',
    'sdbbbdS.ggggg',
    'sdbbbdS...g..',
    'sdddddS...g..',
    'sSSSSSS...g..',
    'sdddddS...g..',
    'sdbbbdS...g..',
    'sdbbbdS...g..',
    'sdddddS...g..',
    'sSSSSSS.ggggg',
    'sdddddS..ggg.',
    'sdbbbdS...g..',
    'sSSSSSS......',
  ]);
  return image;
}

/** Ворон на камне. `bow` — насколько опущена голова, `caw` — раскрыт ли клюв. */
function raven(bow = 0, caw = false) {
  const image = createImage(34, 32);
  const feather = '#525a7c';
  const light = '#8a94b8';
  const dark = '#343a56';
  outlinedEllipse(image, [17, 29, 11, 2.6], '#4a4c5c');
  fill(image, ellipse(15, 28.2, 8, 1), '#74788a');
  for (const x of [15, 19]) fill(image, (px, y) => px === x && y >= 23 && y <= 28, '#a09878');
  // Хвост вниз-вправо.
  const tail = (grow) => (x, y) => x >= 21 - grow && x <= 32 + grow && Math.abs(y - (9 + x * 0.52)) <= 2.2 + grow;
  fill(image, tail(1), OUTLINE);
  fill(image, tail(0), dark);
  outlinedEllipse(image, [18, 17, 7.6, 7], feather);
  fill(image, ellipse(13.5, 17, 3, 5), light);
  fill(image, ellipse(20.5, 17.5, 5.6, 4), OUTLINE);
  fill(image, ellipse(21, 17, 5.2, 3.6), dark);
  for (const y of [15, 17, 19]) fill(image, (x, py) => py === y && x >= 18 && x <= 24, feather);

  const headY = 8.5 + bow;
  const headX = 12 - bow / 2;
  const beak = (grow, tilt) => (x, y) => {
    const along = headX - 3 - x;
    return along >= -grow && along <= 7 + grow && Math.abs(y - headY - 0.5 - along * tilt) <= 1.9 * (1 - along / 9) + grow;
  };
  const beaks = caw ? [-0.35, 0.45] : [0.12];
  for (const tilt of beaks) fill(image, beak(1, tilt), OUTLINE);
  for (const tilt of beaks) fill(image, beak(0, tilt), '#dcd6ba');
  outlinedEllipse(image, [headX, headY, 4.8, 4.6], feather);
  fill(image, ellipse(headX - 0.5, headY - 2, 3, 1.4), light);
  const eyeX = Math.round(headX - 1);
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) setPixel(image, eyeX + dx, Math.round(headY - 0.5) + dy, '#88e8b4');
  return image;
}

const DROWNED = asciiPainter({
  o: OUTLINE, h: '#3c6e60', H: '#26463e', s: '#9cc4b8', d: '#5e8c86', e: '#14222a', g: '#a0ffc4',
});

/** Утопленник: голова в мокрых волосах и рука над водой. `sink` — на сколько пикселей погрузился. */
function drowned(sink = 0) {
  const image = createImage(36, 32);
  const water = 26;
  DROWNED.drawAscii(image, 'drowned hand', [
    '....ooo.....',
    '.ooosso.....',
    '.ossossooo..',
    '.ossossosso.',
    '.ossossosso.',
    '.osssssssdo.',
    'oossssssddo.',
    'osossssssdo.',
    'osssssssddo.',
    '.oosssssdo..',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
    '...osssdo...',
  ], 23, 8 + sink);
  DROWNED.drawAscii(image, 'drowned head', [
    '......oooooo......',
    '....oohhhhhhoo....',
    '...ohhHHhhhHHHo...',
    '..ohHHHHHHHHHHHo..',
    '.ohHHHHHHHHHHHHHo.',
    '.oHHHHsssssHHHHHo.',
    '.oHHssssssssdHHHo.',
    '.oHsssssssssddHHo.',
    '.oHseeesssseeedHo.',
    '.oHseggssssggedHo.',
    '.oHseggssssggedHo.',
    '.oHsseessssseedHo.',
    '.oHsssssddssssdHo.',
    '.oHHsssssssssdHHo.',
    '.oHHsssseeessdHHo.',
    '.oHHsssseeesddHHo.',
    '.oHoosssssssdooHo.',
    '.oo.oodddddoo.oo..',
  ], 3, 7 + sink);

  // Всё ниже воды закрыто волной.
  for (let y = water - 1; y < 32; y++) for (let x = 0; x < 36; x++) image.rgba.set([0, 0, 0, 0], (y * 36 + x) * 4);
  outlinedEllipse(image, [18, water + 1, 16, 3.2], '#1c4a4e');
  fill(image, (x, y) => y === water - 1 && x >= 6 + sink && x <= 20 - sink, '#5aa89a');
  fill(image, (x, y) => y === water && x >= 23 && x <= 31, '#5aa89a');
  fill(image, (x, y) => y === water + 2 && x >= 9 + sink * 2 && x <= 17 + sink * 2, '#3a7c78');
  return image;
}

const CANDLE_WIDTH = 32;

const DIGITS = {
  1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
};

/** Цифра с контуром: читается и на тёмном поле, и на белой вспышке. */
function drawDigit(image, digit, left, top, color) {
  const isInk = (x, y) => DIGITS[digit][y - top]?.[x - left] === '#';
  fill(image, (x, y) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => isInk(x + dx, y + dy))), OUTLINE);
  fill(image, isInk, color);
}

/** Свеча на блюдце. `left` — сколько подсчётов ей осталось: от этого высота, и столько написано рядом; `lean` — наклон огня. */
function candle(left, lean) {
  const image = createImage(CANDLE_WIDTH, 34);
  const top = 28 - left * 3;
  outlinedEllipse(image, [12.5, 30, 10, 2.8], '#4a4c5c');
  fill(image, ellipse(12.5, 29.2, 8, 1.4), '#74788a');
  fill(image, (x, y) => x >= 7 && x <= 18 && y >= top - 1 && y <= 30, OUTLINE);
  fill(image, (x, y) => x >= 8 && x <= 17 && y >= top && y <= 29, '#dcd6ba');
  fill(image, (x, y) => x >= 15 && x <= 17 && y >= top && y <= 29, '#a09878');
  fill(image, (x, y) => x >= 9 && x <= 16 && y === top, '#fffbe4');
  // Потёки воска.
  outlinedEllipse(image, [8, 28.5, 1.8, 1.4], '#dcd6ba');
  fill(image, (x, y) => x === 11 && y >= top + 2 && y <= top + 3, '#a09878');
  fill(image, (x, y) => x === 13 && y >= top + 1 && y <= top + 5 && y <= 28, '#fffbe4');
  const fire = flame(lean, 12 - Math.abs(lean) / 2);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const pixel = fire.rgba.subarray((y * 16 + x) * 4, (y * 16 + x) * 4 + 4);
      const targetY = top - 16 + y;
      if (pixel[3] > 0 && targetY >= 0) image.rgba.set(pixel, (targetY * CANDLE_WIDTH + x + 5) * 4);
    }
  }
  drawDigit(image, left, 24, 14, '#88e8b4');
  return image;
}

const MOON_EYE = asciiPainter({ o: '#1c2436', w: '#f8fffa', g: '#3fb884', G: '#88e8b4', p: '#0a0810' });
/** Глаз луны в небе; `half` — ещё приоткрыт. */
const MOON_EYES = {
  half: ['.......', '.......', '.ooooo.', 'owgpgwo', '.ooooo.', '.......'],
  open: ['..ooo..', '.owGwo.', 'owGppgo', 'owgppgo', '.owgwo.', '..ooo..'],
  left: ['..ooo..', '.oGwwo.', 'oppgwwo', 'oppgwwo', '.ogwwo.', '..ooo..'],
  right: ['..ooo..', '.owwGo.', 'owwGppo', 'owwgppo', '.owwgo.', '..ooo..'],
};

/** Луна в четверть; `twinkle` — какая звезда рядом ярче. Глаз закрыт, а с `eye` открыт, и горят все звёзды. */
function moon(twinkle = 0, eye = null) {
  const image = createImage(32, 32);
  const crescent = (grow) => (x, y) => Math.hypot(x - 14, y - 16) <= 13 + grow && Math.hypot(x - 21, y - 13) > 10.5 - grow;
  fill(image, crescent(1.2), OUTLINE);
  fill(image, crescent(0), '#c8d4dc');
  fill(image, (x, y) => crescent(0)(x, y) && Math.hypot(x - 15, y - 14.5) > 12, '#8496ac');
  fill(image, (x, y) => crescent(-1.5)(x, y) && Math.hypot(x - 12, y - 14) <= 9, '#eef6f4');
  if (eye) MOON_EYE.drawAscii(image, eye, MOON_EYES[eye], 3, 12);
  const closedEye = eye ? [] : [[5, 14], [6, 15], [7, 15], [8, 14]];
  for (const [x, y] of [...closedEye, [8, 22], [9, 23], [10, 23]]) setPixel(image, x, y, '#4a5872');
  [[22, 10], [27, 17], [21, 19]].forEach(([x, y], index) => {
    const isBright = eye !== null || index === twinkle;
    const size = isBright ? 2 : 1;
    fill(image, (px, py) => Math.abs(px - x) + Math.abs(py - y) <= size, isBright ? '#e4fff0' : '#88e8b4');
  });
  return image;
}

const REAPER = asciiPainter({
  o: OUTLINE, c: '#3a3650', C: '#5c5878', d: '#282438', b: '#dcd6ba', B: '#a09878', g: '#88e8b4', v: '#14121c',
});

/** Жнец: капюшон с черепом и коса. `tilt` — сдвиг косы, в пикселях. */
function reaper(tilt = 0) {
  const image = createImage(34, 34);
  const pole = (grow) => (x, y) => y >= 3 - grow && y <= 32 + grow && Math.abs(x - 27 - tilt) <= 0.5 + grow;
  fill(image, pole(1), OUTLINE);
  fill(image, pole(0), '#8a6a48');
  // Лезвие: месяц концом влево.
  const blade = (grow) => (x, y) =>
    y <= 11 + grow && x <= 28 + tilt + grow && Math.hypot((x - 26 - tilt) / 1.35, y - 13) <= 11.5 + grow && Math.hypot((x - 27 - tilt) / 1.35, y - 17) > 12.5 - grow;
  fill(image, blade(1), OUTLINE);
  fill(image, blade(0), '#a8b0c0');
  fill(image, (x, y) => blade(0)(x, y) && !blade(0)(x, y - 1), '#dfe6ee');
  REAPER.drawAscii(image, 'reaper', [
    '.......oooooo.......',
    '.....ooCCccccoo.....',
    '....oCCcccccccdo....',
    '...oCCccccccccddo...',
    '...oCccvvvvvvccdo...',
    '..oCccvvbbbbvvccdo..',
    '..oCcvvbbbbbbvvcdo..',
    '..oCcvbvvbbvvBvcdo..',
    '..oCcvbvgbbgvBvcdo..',
    '..oCcvbbbvvbbBvcdo..',
    '..oCccvbbbbbBvccdo..',
    '..ooCcvvbvbvBvcdoo..',
    '...oCCcvvvvvvccdo...',
    '..oCCcccccccccccdo..',
    '..oCcccccccccccddo..',
    '.oCCcccccCcccccccdo.',
    '.oCccccccCcccccccddo',
    '.oCcccccCccccccccddo',
    'oCCcccccCcccccbbbbdo',
    'oCccccccCccccccccddo',
    'oCcccccCcccccccccddo',
    'oCcccccCccccccccdddo',
    'oCccccCcccccccccdddo',
    'odcoddccodddccoddcdo',
    '.oo.oooo.ooooo.oooo.',
  ], 7, 9);
  return image;
}

/** Весы: на одной чаше обол, на другой череп. `tilt` — насколько обол перевесил, в пикселях. */
function scales(tilt = 0) {
  const image = createImage(36, 32);
  const thick = (test) => (x, y) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => test(x + dx, y + dy)));
  const beamY = (x) => 6 + Math.round(((17.5 - x) / 12) * tilt);
  const beam = (x, y) => x >= 5 && x <= 30 && y >= beamY(x) && y <= beamY(x) + 1;
  const pole = (x, y) => x >= 17 && x <= 18 && y >= 3 && y <= 28;
  const chains = (x, y) =>
    [6, 29].some((cx) => {
      const top = beamY(cx) + 2;
      return y >= top && y <= top + 11 && Math.round(Math.abs(x - cx)) === Math.round((y - top) / 2.6);
    });
  fill(image, thick((x, y) => beam(x, y) || pole(x, y)), OUTLINE);
  fill(image, chains, '#74788a');
  fill(image, (x, y) => beam(x, y) || pole(x, y), COIN);
  fill(image, (x, y) => (beam(x, y) && y === beamY(x)) || (pole(x, y) && x === 17), COIN_LIGHT);
  outlinedEllipse(image, [17.5, 3.5, 2.2, 2.2], '#88e8b4');
  outlinedEllipse(image, [17.5, 29, 8, 2], COIN_SHADE);
  for (const cx of [6, 29]) {
    const top = beamY(cx) + 13;
    if (cx === 6) {
      outlinedEllipse(image, [cx, top - 2, 3.4, 3.2], COIN);
      fill(image, ellipse(cx - 0.5, top - 2.5, 1.6, 1.6), COIN_LIGHT);
    } else {
      outlinedEllipse(image, [cx, top - 2.5, 3.2, 3], '#dcd6ba');
      setPixel(image, cx - 1, top - 3, OUTLINE);
      setPixel(image, cx + 1, top - 3, OUTLINE);
    }
    const plate = (grow) => (x, y) => y >= top - grow && y <= top + 2 + grow && Math.abs(x - cx) <= 5.5 - (y - top) + grow;
    fill(image, plate(1), OUTLINE);
    fill(image, plate(0), COIN_SHADE);
    fill(image, (x, y) => plate(0)(x, y) && y === top, COIN_LIGHT);
  }
  return image;
}

const HOUND = asciiPainter({ o: OUTLINE, h: '#665c7c', H: '#9488ac', b: '#80759a', g: '#88e8b4', w: '#fffbe4', n: '#1c1828' });

/** Трёхголовый пёс у врат. `turn` — какая из боковых голов приподнята: -1 левая, 1 правая. */
function hound(turn = 0) {
  const image = createImage(38, 33);
  // Шеи расходятся от груди к головам.
  for (const x of [9, 28]) outlinedEllipse(image, [x, 20, 5, 5.5], '#4c4460');
  outlinedEllipse(image, [18.5, 14, 5, 7], '#4c4460');
  outlinedEllipse(image, [18.5, 23.5, 11.5, 8.2], '#4c4460');
  fill(image, ellipse(18.5, 22, 5, 6), '#5c5272');
  for (const x of [12, 25]) {
    outlinedEllipse(image, [x, 28.5, 3.4, 3.2], '#665c7c');
    for (const dx of [-1, 1]) fill(image, (px, y) => px === x + dx && y >= 30, OUTLINE);
  }
  const head = [
    '.oo.......oo.',
    'oHho.....ohHo',
    'oHhhooooohhHo',
    'oohhhhhhhhhoo',
    '.ohgghhhggho.',
    '.ohhghhhghho.',
    '..ohhhhhhho..',
    '..ohbnnnbho..',
    '...obbnbbo...',
    '...onnnnno...',
    '...onwnwno...',
    '...obbbbbo...',
    '....ooooo....',
  ];
  HOUND.drawAscii(image, 'left head', head, 0, turn < 0 ? 7 : 9);
  HOUND.drawAscii(image, 'right head', head, 25, turn > 0 ? 7 : 9);
  HOUND.drawAscii(image, 'middle head', head, 12, turn === 0 ? 2 : 3);
  return image;
}

/** Награда «артефакт»: огранённый камень. */
function artifactIcon() {
  const image = createImage(13, 13);
  const gem = (grow) => (x, y) => Math.abs(x - 6) + Math.abs(y - 6) <= 4.5 + grow;
  fill(image, gem(1.5), OUTLINE);
  fill(image, gem(0), '#3c9c7c');
  fill(image, (x, y) => gem(0)(x, y) && x <= 6 && y <= 6, '#88e8b4');
  fill(image, (x, y) => Math.abs(x - 5) + Math.abs(y - 4) <= 1, '#e4fff0');
  return image;
}

/** Весло наискосок, лопастью в воде. `sway` — сдвиг рукояти, в пикселях. */
function oar(sway = 0) {
  const image = createImage(32, 34);
  outlinedEllipse(image, [11, 29, 9.5, 2.6], '#1c4a4e');
  // Ось весла: от рукояти справа сверху к лопасти слева снизу.
  const top = { x: 25 + sway, y: 3 };
  const bottom = { x: 9, y: 28 };
  const length = Math.hypot(top.x - bottom.x, top.y - bottom.y);
  const ux = (bottom.x - top.x) / length;
  const uy = (bottom.y - top.y) / length;
  const part = (from, to, width) => (x, y) => {
    const along = (x - top.x) * ux + (y - top.y) * uy;
    const across = Math.abs(-(x - top.x) * uy + (y - top.y) * ux);
    return along >= from && along <= to && across <= width;
  };
  const blade = (grow) => part(17 - grow, length + grow, 3.6 + grow);
  const pole = (grow) => part(-grow, 18, 1.1 + grow);
  fill(image, (x, y) => blade(1.1)(x, y) || pole(1.1)(x, y), OUTLINE);
  fill(image, pole(0), '#a07c54');
  fill(image, blade(0), '#8a6a48');
  fill(image, part(19, length - 2, 0.7), '#c09a6a');
  fill(image, part(17, 18.4, 3.6), '#88e8b4');
  fill(image, part(-1, 2.5, 1.8), '#dcd6ba');
  // Вода закрывает конец лопасти.
  fill(image, (x, y) => ellipse(11, 29.6, 8.5, 1.8)(x, y), '#1c4a4e');
  fill(image, (x, y) => y === 28 && x >= 4 + sway && x <= 9 + sway, '#5aa89a');
  fill(image, (x, y) => y === 30 && x >= 11 - sway && x <= 17 - sway, '#3a7c78');
  return image;
}

/** Водоворот: рукава закручиваются к чёрной воронке. `turn` — поворот, доля шага между рукавами. */
function whirlpool(turn = 0) {
  const image = createImage(36, 32);
  const cx = 17.5;
  const cy = 16;
  const squash = 1.25;
  const arms = 3;
  const radius = (x, y) => Math.hypot(x - cx, (y - cy) * squash);
  fill(image, (x, y) => radius(x, y) <= 17, OUTLINE);
  fill(image, (x, y) => radius(x, y) <= 15.8, '#1c4a4e');
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const r = radius(x, y);
      if (r > 15.8 || r < 3) continue;
      const angle = Math.atan2((y - cy) * squash, x - cx) / (2 * Math.PI);
      const wave = (((angle * arms + r * 0.16 - turn) % 1) + 1) % 1;
      if (wave < 0.16) setPixel(image, x, y, r > 9 ? '#a8dccc' : '#5aa89a');
      else if (wave < 0.42) setPixel(image, x, y, '#3a7c78');
    }
  }
  fill(image, (x, y) => radius(x, y) <= 4, '#14222a');
  fill(image, (x, y) => radius(x, y) <= 2.4, OUTLINE);
  return image;
}

const ARTIFACT = asciiPainter({
  w: '#e4fff0', g: '#88e8b4', G: '#3c9c7c', D: '#1c5a50', b: '#dcd6ba', B: '#a09878', y: '#f0e0a4', Y: '#b89c58',
  s: '#c4ccd8', S: '#6c7486', p: '#a07c54', P: '#6e523a', r: '#3e3c52', R: '#6a6882', v: '#12101a',
});

/** Артефакты 16×16: стоят в нишах колонны на тёмном фоне, поэтому без контура. */
const ARTIFACTS = {
  tide: [
    '................',
    '.....wwwww......',
    '...wwggggggw....',
    '..wggGGGGggg....',
    '..wgGG...Ggg....',
    '.wgGG.....gg....',
    '.wgGG....gg.....',
    '.wgGGG..........',
    '.wggGGG.........',
    '.wggGGGG......ww',
    '.gggGGGGGG..wwgg',
    '.ggGGGGGGGGGgggG',
    'wggGDDDGGGGGGGGG',
    'ggGDDDDDDGGGDDGG',
    'GGDDGGDDDDDDDDDD',
    'DDDDDDDDDDDDDDDD',
  ],
  fullMoon: [
    '................',
    '.....wwwwww.....',
    '...wwwwwwwwbb...',
    '..wwwBBwwwwwbb..',
    '..wwBBBBwwwwbb..',
    '.wwwBBBBwwwwwbb.',
    '.wwwwBBwwwwwwbb.',
    '.wwwwwwwwwBBwbb.',
    '.wwwwwwwwBBBBbb.',
    '.wwwBwwwwBBBBbb.',
    '.wwwwwwwwwBBbbb.',
    '..wwwwwBwwwwbb..',
    '..bwwwwwwwwbbb..',
    '...bbwwwwbbbb...',
    '.....bbbbbb.....',
    '................',
  ],
  scarecrow: [
    '......PPPP......',
    '.....PPPPPP.....',
    '...pppppppppp...',
    '.....bbbbbb.....',
    '.....bvbbvb.....',
    '.....bbbbbb.....',
    '......bvvb......',
    '.rRRRRRRRRRRRRr.',
    'pRRRRRRRRRRRRRRp',
    'p..rRRRRRRRRr..p',
    '....RRrRRrRR....',
    '....RRRRRRRR....',
    '....RRRrrRRR....',
    '....r.RppR.r....',
    '.......pp.......',
    '.......pp.......',
  ],
  longWick: [
    '......g.........',
    '.....gwg........',
    '.....gwg........',
    '......s...ss....',
    '......s..s..s...',
    '......s..s..s...',
    '.......ss...s...',
    '...........s....',
    '.........ss.....',
    '........s.......',
    '...bbbbbsbbbb...',
    '...bbbbbbbbBB...',
    '...bbbbbbbbBB...',
    '...bBbbbbbbBB...',
    '...bbbbbbbbBB...',
    '..SSSSSSSSSSSS..',
  ],
  kindSpade: [
    '.pppp...........',
    '..pp............',
    '..pp............',
    '..pp....yyyy....',
    '..pp...yYYYYY...',
    '..pp..yYyyyyYY..',
    '..pp..yYyvvyYY..',
    '..pp..yYyvvyYY..',
    '..pp..yYyyyyYY..',
    'ssssss.YYYYYY...',
    'swsssS..YYYY....',
    'swsssS..........',
    'swsssS....g.....',
    'ssssSS...ggg....',
    '.ssSS.....g.....',
    '..sS............',
  ],
  charonHand: [
    '......bb........',
    '...bb.bB.bb.....',
    '...bB.bB.bB.....',
    '............bb..',
    '...bb.bb.bb.bB..',
    '...bB.bB.bB.....',
    '............bb..',
    '...bb.bb.bb.bB..',
    'bb.bB.bB.bB.bB..',
    'bBbbbbbbbbbbbB..',
    '.bbbbbbbbbbbB...',
    '..bbbbbbbbbBB...',
    '...bbbbbbbBB....',
    '...rrrrrrrrr....',
    '..rRRRRRRRRRr...',
    '..rRRRgRRRRRr...',
  ],
};

function artifact(name) {
  const image = createImage(16, 16);
  ARTIFACT.drawAscii(image, name, ARTIFACTS[name]);
  return image;
}

/** Могила: покосившийся камень с крестом над холмиком. `wisp` — огонёк над землёй, 0–3: нет его, растёт, поднимается. */
function grave(wisp = 0) {
  const image = createImage(38, 36);
  const stone = (grow) => (x, y) => {
    // Камень чуть наклонён: каждый ряд сдвинут вправо кверху.
    const middle = 17 + (28 - y) * 0.09;
    const half = 8.5 + grow;
    if (y > 29 || y < 3 - grow) return false;
    return y >= 11 ? Math.abs(x - middle) <= half : ((x - middle) / half) ** 2 + ((y - 11) / (8 + grow)) ** 2 <= 1;
  };
  fill(image, stone(1.2), OUTLINE);
  fill(image, stone(0), '#6c7486');
  fill(image, (x, y) => stone(0)(x, y) && !stone(0)(x - 2, y - 1), '#a4aab8');
  fill(image, (x, y) => stone(0)(x, y) && !stone(0)(x + 2, y), '#4a5062');
  const block = (left, top, width, height, color) =>
    fill(image, (x, y) => x >= left && x < left + width && y >= top && y < top + height, color);
  block(17, 8, 3, 13, '#2c303e');
  block(13, 12, 11, 3, '#2c303e');
  for (const [x, y] of [[23, 19], [22, 20], [22, 21], [21, 22], [22, 23]]) setPixel(image, x, y, '#2c303e');
  outlinedEllipse(image, [18, 30.5, 16, 4.6], '#4a3c42');
  fill(image, (x, y) => ellipse(16, 29.4, 12, 2.4)(x, y), '#665258');
  for (const [x, y] of [[7, 30], [12, 32], [20, 31], [26, 30], [24, 33], [30, 32]]) setPixel(image, x, y, '#332a32');
  if (wisp > 0) {
    const y = 27 - wisp * 4;
    outlinedEllipse(image, [30, y, 2.4, 3.2], '#3c9c7c');
    fill(image, ellipse(30, y + 0.6, 1.2, 1.7), '#c8ffe0');
  }
  return image;
}

/** Призрак: балахон с волнистым краем. `wave` — фаза края и парения, 0–3. */
function ghost(wave = 0) {
  const image = createImage(34, 36);
  const lift = [0, 1, 2, 1][wave];
  const cx = 16.5;
  const shape = (grow) => (x, y) => {
    const top = y + lift;
    if (top < 15) return ellipse(cx, 15, 10.5 + grow, 11.5 + grow)(x, top);
    const hem = 29 + 2.2 * Math.sin(x * 0.85 + wave * (Math.PI / 2));
    return Math.abs(x - cx) <= 10.5 + grow + (top - 15) * 0.12 && top <= hem + grow;
  };
  fill(image, shape(1.2), OUTLINE);
  fill(image, shape(0), '#cdeee2');
  fill(image, (x, y) => shape(0)(x, y) && !shape(0)(x + 4, y), '#84b8ac');
  fill(image, (x, y) => shape(0)(x, y) && !shape(0)(x - 2, y - 1), '#f4fffa');
  for (const x of [12.5, 20.5]) {
    fill(image, ellipse(x, 14.5 - lift, 2.3, 3.2), OUTLINE);
    setPixel(image, Math.floor(x), 14 - lift, '#88e8b4');
  }
  fill(image, ellipse(cx, 21 - lift, 1.9, 2.4), OUTLINE);
  return image;
}

const MOURNER = asciiPainter({
  o: OUTLINE, v: '#46648c', V: '#6c90b8', d: '#2c4264', s: '#d8c8b8', S: '#a89484', k: '#5a4a50', c: COIN, C: COIN_LIGHT, e: COIN_DARK,
});

/** Плакальщица: склонённая голова под синим покрывалом, в ладонях обол. `tear` — слеза, 0–3: нет её, ползёт вниз. */
function mourner(tear = 0) {
  const image = createImage(30, 34);
  MOURNER.drawAscii(image, 'mourner', [
    '.........oooooooo...........',
    '.......ooVVVVvvvvoo.........',
    '......oVVVvvvvvvvvvo........',
    '.....oVVvvvvvvvvvvvdo.......',
    '....oVVvvvddddddvvvvdo......',
    '....oVvvvdkkkkkkdvvvdo......',
    '...oVVvvdkssssssskvvddo.....',
    '...oVvvvdkssssssssdvvdo.....',
    '...oVvvvdssssssssSdvvdo.....',
    '...oVvvvdskkssskkSdvvdo.....',
    '...oVvvvdsssssssSSdvvdo.....',
    '...oVvvvdsssssssSSdvvdo.....',
    '...oVvvvvdsskkssSdvvvdo.....',
    '...oVvvvvvdssssSdvvvvdo.....',
    '...oVvvvvvvdSSSdvvvvvdo.....',
    '..oVVvvvvvvvddddvvvvvddo....',
    '..oVvvvvvvvvvvvvvvvvvvdo....',
    '.oVVvvvvvvvvvvvvvvvvvvddo...',
    '.oVvvvvdvvvvvvvvvvdvvvvdo...',
    'oVVvvvddvvooooooovddvvvddo..',
    'oVvvvvdvvoCCcccceovdvvvvdo..',
    'oVvvvvdvvoCcceccceovdvvvdo..',
    'oVvvvvdssoCccceceeossdvvdo..',
    'oVvvvvdsssoccccceosssdvvdo..',
    'oVvvvvvdsssooooosSSSdvvvdo..',
    'oVvvvvvvdsssssssSSSdvvvvdo..',
    'oVvvvvvvvddSSSSSSddvvvvvdo..',
    'oVvvvvvvvvvddddddvvvvvvddo..',
    'oVvvvvvvvvvvvvvvvvvvvvvddo..',
    'odvvvdvvvvvdvvvvvdvvvvdddo..',
    '.oddddddddddddddddddddddo...',
    '..oooooooooooooooooooooo....',
  ], 2, 1);
  if (tear > 0) {
    const y = 9 + tear * 2;
    setPixel(image, 13, y, '#c8ffe0');
    setPixel(image, 13, y + 1, '#88e8b4');
  }
  return image;
}

/** Погребальная урна с костяным ободом. `ash` — струйка пепла над крышкой, 0–3: нет её, поднимается. */
function urn(ash = 0) {
  const image = createImage(30, 36);
  const profile = (y) => {
    if (y >= 8 && y < 11) return 6;
    if (y >= 11 && y < 14) return 4.5;
    if (y >= 14 && y < 29) return 4.5 + 7 * Math.sin(((y - 13) / 17) * Math.PI * 0.86);
    if (y >= 29 && y < 32) return 6;
    return -1;
  };
  const body = (grow) => (x, y) => {
    const rows = grow ? [y - 1, y, y + 1] : [y];
    return rows.some((row) => profile(row) > 0 && Math.abs(x - 14.5) <= profile(row) + grow);
  };
  outlinedEllipse(image, [14.5, 6.5, 2.4, 2.4], '#dcd6ba');
  fill(image, body(1), OUTLINE);
  fill(image, body(0), '#7c4a5c');
  fill(image, (x, y) => body(0)(x, y) && !body(0)(x - 3, y), '#a86c7c');
  fill(image, (x, y) => body(0)(x, y) && !body(0)(x + 4, y), '#54304a');
  const band = (from, to) => (x, y) => body(0)(x, y) && y >= from && y < to;
  fill(image, band(8, 10), '#dcd6ba');
  fill(image, band(18, 19), '#dcd6ba');
  fill(image, band(25, 26), '#dcd6ba');
  fill(image, band(30, 32), '#a09878');
  for (const x of [9, 13, 17, 21]) {
    setPixel(image, x, 21, '#88e8b4');
    setPixel(image, x, 22, '#88e8b4');
    setPixel(image, x - 1, 22, '#3c9c7c');
  }
  if (ash > 0) {
    for (const [x, y] of [[17, 4], [19, 3], [18, 1], [20, 0]].slice(ash - 1, ash + 1)) setPixel(image, x, y, '#a4aab8');
  }
  return image;
}

const SCRIBE = asciiPainter({
  o: OUTLINE, r: '#6e5236', R: '#947048', d: '#48341f', s: '#d8c0a0', S: '#a88c70', w: '#ece8dc', W: '#b8b4b0', p: '#e8dcb0', P: '#b4a478', i: '#4a3c42', k: '#3a2c30',
});

/** Летописец: старик с белой бородой над раскрытой книгой. `stroke` — сдвиг пера, в пикселях. */
function scribe(stroke = 0) {
  const image = createImage(36, 36);
  SCRIBE.drawAscii(image, 'scribe', [
    '..........oooooooo..........',
    '........ooRRrrrrrroo........',
    '.......oRRrrrrrrrrrdo.......',
    '......oRRrrddddddrrddo......',
    '......oRrrdssssssdrrdo......',
    '......oRrdssssssssdrdo......',
    '......oRrdswwsswwSdrdo......',
    '......oRrdskksskkSdrdo......',
    '......oRrdssssssSSdrdo......',
    '......oRrdwwwsswwwdrdo......',
    '......oRrwwwwwwwwwWrdo......',
    '.....oRRrwwwwkkwwwWrddo.....',
    '....oRRrrwwwwwwwwWWrrddo....',
    '...oRRrrrrwwwwwwwWrrrrddo...',
    '..oRRrrrrrwwwwwwWWrrrrrddo..',
    '..oRrrrrrrrwwwwwWrrrrrrrdo..',
    '..oRrrrrrrrrwwWWrrrrrrrrdo..',
    '.oooooooooorrwWrroooooooooo.',
    'oppppppppppoorrooppppppppppo',
    'oppiiiiiipppoooopppiiiiippPo',
    'oppppppppppppoopppppppppppPo',
    'oppiiiiiiippppPppiiiiiippPPo',
    'oppppppppppppPPppppppppppPPo',
    'oppiiiippppppPPppiiipppppPPo',
    'oppppppppppppPPppppppppppPPo',
    'oPPPPPPPPPPPPooPPPPPPPPPPPPo',
    '.oooooooooooo..oooooooooooo.',
  ], 3, 6);
  // Перо: светлый стержень наискось, остриём в правую страницу.
  for (let step = 0; step < 11; step++) {
    const x = 25 + stroke + Math.floor(step * 0.7);
    const y = 28 - step;
    for (const dx of [-1, 2]) setPixel(image, x + dx, y, OUTLINE);
    setPixel(image, x, y, step < 2 ? '#3a2c30' : '#f4fffa');
    setPixel(image, x + 1, y, step < 2 ? '#3a2c30' : '#88e8b4');
  }
  return image;
}

/** Цепь: два звена плашмя и одно между ними ребром. `glint` — где сейчас блик, как у обола. */
function chain(glint = null) {
  const image = createImage(40, 24);
  const band = (cx, rx, ry) => (x, y) => ellipse(cx, 11.5, rx, ry)(x, y) && !ellipse(cx, 11.5, rx - 3.2, ry - 3.2)(x, y);
  for (const cx of [9.5, 29.5]) {
    fill(image, (x, y) => ellipse(cx, 11.5, 9.6, 9.6)(x, y) && !ellipse(cx, 11.5, 4, 4)(x, y), OUTLINE);
    fill(image, band(cx, 8.4, 8.4), '#74788a');
    fill(image, (x, y) => band(cx, 8.4, 8.4)(x, y) && y < 9, '#a4aab8');
    fill(image, (x, y) => band(cx, 8.4, 8.4)(x, y) && y > 16, '#4a4c5c');
  }
  // Среднее звено повёрнуто ребром и продето в оба крайних.
  outlinedEllipse(image, [19.5, 11.5, 9, 2.6], '#8c94a6');
  fill(image, (x, y) => y === 10 && x >= 13 && x <= 25, '#dcd6ba');
  if (glint !== null) {
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const isMetal = image.rgba[(y * image.width + x) * 4] > 60;
        if (isMetal && Math.abs(x + y - glint) <= 2) setPixel(image, x, y, '#88e8b4');
      }
    }
  }
  return image;
}

/** Метка над тем, кого заберёт жнец. */
function skullMark() {
  const image = createImage(11, 11);
  asciiPainter({ o: OUTLINE, w: '#fffbe4', W: '#c8bc98', r: '#d05c5c' }).drawAscii(image, 'skull mark', [
    '..ooooooo..',
    '.owwwwwwWo.',
    'owwwwwwwwWo',
    'owoowwoowWo',
    'owroowoorWo',
    'owoowwoowWo',
    '.owwwoowWo.',
    '..owwwwWo..',
    '..owowowo..',
    '..owowowo..',
    '...ooooo...',
  ]);
  return image;
}

/** Метка над тем, кого утопит водоворот. */
function dropMark() {
  const image = createImage(11, 11);
  asciiPainter({ o: OUTLINE, b: '#58bec4', B: '#2f7f90', w: '#e4fff0' }).drawAscii(image, 'drop mark', [
    '.....o.....',
    '....obo....',
    '....obo....',
    '...obbbo...',
    '..obbbbbo..',
    '..obwbbBo..',
    '.obwbbbbBo.',
    '.obwbbbbBo.',
    '.obbbbbBBo.',
    '..obBBBBo..',
    '...ooooo...',
  ]);
  return image;
}

const HINT_ICON = asciiPainter({ h: '#a4aab8', H: '#dcd6ba', d: '#6a7080', o: OUTLINE, g: '#88e8b4', c: '#16101e' });

/** Картинки подсказок вместо слов: рядом со значком кнопки. */
const HINT_ICONS = {
  // Мешочек, завязанный шнурком, — инвентарь.
  bag: [
    '..HH.HH.HH..',
    '...HHHHHh...',
    '....gggg....',
    '...HHhhhd...',
    '..HHhhhhhd..',
    '.HHhhhhhhhd.',
    '.Hhhhhhhhhd.',
    '.Hhhhhhhhhd.',
    '.Hhhhhhhhhd.',
    '.hhhhhhhhdd.',
    '..hhhhhddd..',
  ],
  // Кнопка Start с тремя полосками — меню. Формой и цветом как L и R из `buttonIcons` движка.
  menu: [
    '.................',
    '.hhhhhhhhhhhhhhh.',
    'hhhhhhhhhhhhhhhhh',
    'hhhhccccccccchhhh',
    'hhhhhhhhhhhhhhhhh',
    'hhhhccccccccchhhh',
    'hhhhhhhhhhhhhhhhh',
    'hhhhccccccccchhhh',
    'hhhhhhhhhhhhhhhhh',
    '.hhhhhhhhhhhhhhh.',
    '.................',
  ],
  // Стрелка назад — закрыть. Не крестик: его приняли бы за кнопку X.
  back: [
    '...HH......',
    '..HHH......',
    '.HHHHHHHH..',
    'HHHHHHHHHh.',
    '.hhhhhhhhhh',
    '..hhh...hhh',
    '...hh....hh',
    '........hhh',
    '....hhhhhh.',
    '....hhhhh..',
  ],
};

function hintIcon(name) {
  const rows = HINT_ICONS[name];
  const image = createImage(rows[0].length, rows.length);
  HINT_ICON.drawAscii(image, name, rows);
  return image;
}

// Кости на корпусе автомата: чуть светлее самого корпуса, чтобы не спорить с символами и надписями.
const BONES = asciiPainter({ l: '#3a3546', m: '#2d2838', d: '#0f0b16' });
const BONE_ROWS = {
  skull: [
    '..................',
    '.....lllllll......',
    '....lmmmmmmml.....',
    '...lmmmmmmmmml....',
    '...lmmmmmmmmmm....',
    '...mdddmmmdddm....',
    '...mdddmmmdddm....',
    '...mmddmdmddmm....',
    '....mmmdddmmm.....',
    '.....mmmmmmm......',
    '.....mdmdmdm......',
    '.....mdmdmdm......',
    '..................',
  ],
  profile: [
    '..................',
    '......llllll......',
    '....llmmmmmmm.....',
    '...lmmmmmmmmmm....',
    '...lmmmmmmmmmm....',
    '...mdddmmmmmmm....',
    '...mdddmmmmmmm....',
    '..dmmddmmdmmm.....',
    '..mmmmmmddmm......',
    '...mdmdmm.........',
    '....mmmmmmm.......',
    '.....mmmmm........',
    '..................',
  ],
  bone: [
    '..................',
    '..................',
    '..................',
    '..................',
    '.ll............ll.',
    'lmml..........lmml',
    'mmmmllllllllllmmmm',
    'mmmmmmmmmmmmmmmmmm',
    'mmm............mmm',
    '.mm............mm.',
    '..................',
    '..................',
    '..................',
  ],
  slanted: [
    '............ll....',
    '...........lmml...',
    '...........lmmmll.',
    '..........lmmmmmm.',
    '.........lmmmmmm..',
    '........lmm.......',
    '.......lmm........',
    '......lmm.........',
    '..lllmmm..........',
    '.lmmmmmm..........',
    '.mmmmmm...........',
    '...mmm............',
    '...mm.............',
  ],
  crossed: [
    '..ll..........ll..',
    '.lmml........lmml.',
    '.mmmml......lmmmm.',
    '..mmmmll..llmmmm..',
    '.....mmmllmmm.....',
    '.......mmmm.......',
    '......lmmmml......',
    '....llmm..mmll....',
    '..llmmm....mmmll..',
    '.lmmmm......mmmml.',
    '.mmmm........mmmm.',
    '..mm..........mm..',
    '..................',
  ],
  ribs: [
    '.........l........',
    '...llllllmllllll..',
    '..lmmmmmmmmmmmmm..',
    '..mm.....m.....mm.',
    '..m.llllllllll..m.',
    '..mlmmmmmmmmmm..m.',
    '...mm....m...mm...',
    '...m.llllmlll.m...',
    '...mlmmmmmmmm.m...',
    '....m....m...m....',
    '......lllml.......',
    '......mmmmm.......',
    '.........m........',
  ],
  shards: [
    '..................',
    '..................',
    '..ll..............',
    '..lmm.......l.....',
    '...mmm.....lmm....',
    '............mm....',
    '..................',
    '.......lll........',
    '......lmmmm.......',
    '.......mm.........',
    '..............ll..',
    '...ll.........mm..',
    '...mm.............',
  ],
};

function bone(name) {
  const rows = BONE_ROWS[name];
  const image = createImage(rows[0].length, rows.length);
  BONES.drawAscii(image, name, rows);
  return image;
}

const CANDLES = { candle2: 2, candle1: 1 };

writePngs(ASSETS_DIR, {
  'sprites/obol.png': frameSheet([obol(), obol(13), obol(21), obol(29), obol(37), obol(45)]),
  'sprites/moth.png': frameSheet([moth(), moth(0.5), moth(1)]),
  'sprites/lily.png': frameSheet([lily(), lily(-1), lily(1)]),
  'sprites/digger.png': frameSheet([digger(), digger(4), digger(8, 1)]),
  'sprites/raven.png': frameSheet([raven(), raven(3), raven(0, true)]),
  'sprites/drowned.png': frameSheet([drowned(), drowned(1), drowned(2)]),
  ...Object.fromEntries(
    Object.entries(CANDLES).map(([id, left]) => [`sprites/${id}.png`, frameSheet([candle(left, 0), candle(left, -2), candle(left, 2)])]),
  ),
  'sprites/oar.png': frameSheet([oar(), oar(-2), oar(2)]),
  'sprites/whirlpool.png': frameSheet([whirlpool(), whirlpool(1 / 3), whirlpool(2 / 3)]),
  'sprites/moon.png': frameSheet([moon(), moon(1), moon(2)]),
  'sprites/moon-awake.png': frameSheet(Object.keys(MOON_EYES).map((eye) => moon(0, eye))),
  'sprites/reaper.png': frameSheet([reaper(), reaper(-1), reaper(1)]),
  'sprites/scales.png': frameSheet([scales(), scales(2), scales(-2)]),
  'sprites/hound.png': frameSheet([hound(), hound(-1), hound(1)]),
  ...Object.fromEntries(Object.keys(ARTIFACTS).map((id) => [`sprites/artifact-${id}.png`, artifact(id)])),
  'sprites/grave.png': frameSheet([0, 1, 2, 3].map(grave)),
  'sprites/mourner.png': frameSheet([0, 1, 2, 3].map(mourner)),
  'sprites/urn.png': frameSheet([0, 1, 2, 3].map(urn)),
  'sprites/scribe.png': frameSheet([0, -2, 2].map(scribe)),
  'sprites/chain.png': frameSheet([chain(), chain(16), chain(30), chain(44)]),
  'sprites/ghost.png': frameSheet([0, 1, 2, 3].map(ghost)),
  'sprites/mark-skull.png': skullMark(),
  'sprites/mark-drop.png': dropMark(),
  'sprites/reward-artifact.png': artifactIcon(),
  'sprites/hint-bag.png': hintIcon('bag'),
  'sprites/hint-menu.png': hintIcon('menu'),
  'sprites/hint-back.png': hintIcon('back'),
  'sprites/coin.png': coin(),
  'sprites/shift.png': frameSheet([
    shift('#84889a', '#4a4c5c', '#dcd6ba', '#88e8b4'),
    shift('#e4fff0', '#88e8b4', '#ffffff', '#e4fff0'),
    shift('#4a4c5c', '#32333f', '#4a4c5c', '#4a4c5c'),
  ]),
  'sprites/boat.png': frameSheet([boat(6), boat(9), boat(12), boat(9)]),
  'sprites/dead-tree.png': deadTree(),
  'sprites/dead-sapling.png': deadSapling(),
  'sprites/gravestone.png': gravestone(),
  'sprites/cross.png': cross(),
  'sprites/skull.png': skull(),
  'sprites/lantern.png': frameSheet([lantern(true), lantern(false)]),
  'sprites/gate.png': gate(),
  'sprites/column.png': column(),
  'sprites/flame.png': frameSheet([flame(0, 15), flame(3, 13), flame(-1, 14), flame(-3, 12)]),
  'sprites/bones.png': frameSheet(Object.keys(BONE_ROWS).map(bone)),
  'sprites/mist.png': frameSheet([mist(0), mist(1)]),
});
