// Общие помощники для art/generate.mjs игр: пиксель-арт из ASCII-рисунков и
// запись PNG без зависимостей. Картинка — { width, height, rgba }, цвета —
// строки '#rrggbb'.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function createImage(width, height) {
  return { width, height, rgba: Buffer.alloc(width * height * 4) };
}

function parseColor(hex) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).concat(255);
}

/** Закрасить пиксель непрозрачным цветом. За краями картинки — ничего. */
export function setPixel(image, x, y, hex) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  image.rgba.set(parseColor(hex), (y * image.width + x) * 4);
}

/** Копия рисунка с заменёнными строками: `{ номер строки: новая строка }`. */
export function withRows(rows, changes) {
  return rows.map((row, index) => changes[index] ?? row);
}

/** Копия рисунка с заменой символов: `{ символ: на что заменить }`, остальные как есть. */
export function recolor(rows, map) {
  return rows.map((row) => [...row].map((char) => map[char] ?? char).join(''));
}

/**
 * Рисование ASCII-рисунков палитрой `colors` (символ → цвет). В рисунке
 * '.' — прозрачный пиксель, остальные символы ищутся в палитре.
 */
export function asciiPainter(colors) {
  /** Рисунок в картинку с левым верхним углом в (left, top). `name` — для сообщений об ошибках. */
  function drawAscii(image, name, rows, left = 0, top = 0) {
    rows.forEach((row, y) => {
      if (row.length !== rows[0].length) {
        throw new Error(`${name}: строка ${y} длиной ${row.length}, а не ${rows[0].length}`);
      }
      [...row].forEach((char, x) => {
        if (char === '.') return;
        const color = colors[char];
        if (!color) throw new Error(`${name}: нет цвета для '${char}'`);
        setPixel(image, left + x, top + y, color);
      });
    });
  }

  /** Лист квадратных кадров `size`×`size` в ряд, в порядке ключей `frames`. */
  function sheet(frames, size) {
    const entries = Object.entries(frames);
    const image = createImage(size * entries.length, size);
    entries.forEach(([name, rows], index) => {
      if (rows.length !== size || rows[0].length !== size) throw new Error(`${name}: не ${size}×${size}`);
      drawAscii(image, name, rows, index * size);
    });
    return image;
  }

  return { drawAscii, sheet };
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

export function encodePng({ width, height, rgba }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // бит на канал
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Записать картинки `{ 'путь/файл.png': image }` в `dir`, создав папки. */
export function writePngs(dir, outputs) {
  for (const [file, image] of Object.entries(outputs)) {
    const path = join(dir, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, encodePng(image));
    console.log(`${file}: ${image.width}×${image.height}`);
  }
}
