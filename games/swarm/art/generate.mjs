// Пиксель-арт swarm: картинки карт и значок стоимости.
// Запуск из корня репозитория:
//   node games/swarm/art/generate.mjs
// Пишет PNG в games/swarm/assets/. Порядок кадров в листах — как в resources.ts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asciiPainter, createImage, writePngs } from '../../../tools/pixelart.mjs';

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
};

/** Каждый цвет картинки → тусклый: светлые части светлее, остальное темнее. */
const DIM = { c: 'd', C: 'D', w: 'D', y: 'D', o: 'd', r: 'd' };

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

const { drawAscii, sheet } = asciiPainter(COLORS);

function dim(rows) {
  return rows.map((row) => [...row].map((char) => DIM[char] ?? char).join(''));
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

writePngs(ASSETS_DIR, {
  'sprites/cards.png': cardArt(),
  'sprites/bolt.png': bolts(),
});
