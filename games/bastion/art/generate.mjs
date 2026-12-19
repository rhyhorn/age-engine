// Пиксель-арт bastion: пушка, вспышка у дула, летун, его снаряд и взрыв.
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

const BURST_SIZE = 24;
// Кольцо взрыва по кадрам: внутренний и внешний радиус и цвет.
const BURST_RINGS = [
  { inner: 0, outer: 5, color: '#f6ffd0' },
  { inner: 2, outer: 8, color: '#b8f04a' },
  { inner: 6, outer: 10, color: '#b8f04a' },
  { inner: 9, outer: 11, color: '#5a9a2a' },
];

function drawBurst() {
  const image = createImage(BURST_SIZE * BURST_RINGS.length, BURST_SIZE);
  BURST_RINGS.forEach(({ inner, outer, color }, frame) => {
    for (let y = 0; y < BURST_SIZE; y++) {
      for (let x = 0; x < BURST_SIZE; x++) {
        const distance = Math.hypot(x + 0.5 - BURST_SIZE / 2, y + 0.5 - BURST_SIZE / 2);
        if (distance >= inner && distance < outer) setPixel(image, frame * BURST_SIZE + x, y, color);
      }
    }
  });
  return image;
}

const cannon = createImage(CANNON[0].length, CANNON.length);
drawAscii(cannon, 'cannon', CANNON);

writePngs(ASSETS_DIR, {
  'sprites/cannon.png': cannon,
  'sprites/flash.png': sheet(FLASH, 12),
  'sprites/flyer.png': sheet(FLYER, 24),
  'sprites/charge.png': sheet(CHARGE, 8),
  'sprites/burst.png': drawBurst(),
});
