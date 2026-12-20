import { unzlibSync } from 'fflate';
import type { Bitmap } from '../graphics/Bitmap.ts';
import { rgba } from '../graphics/color.ts';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const ColorType = {
  Gray: 0,
  Rgb: 2,
  Indexed: 3,
  GrayAlpha: 4,
  Rgba: 6,
} as const;

const CHANNELS: Record<number, number> = {
  [ColorType.Gray]: 1,
  [ColorType.Rgb]: 3,
  [ColorType.Indexed]: 1,
  [ColorType.GrayAlpha]: 2,
  [ColorType.Rgba]: 4,
};

interface Header {
  readonly width: number;
  readonly height: number;
  readonly bitDepth: number;
  readonly colorType: number;
}

export function decodePng(bytes: Uint8Array): Bitmap {
  if (!SIGNATURE.every((b, i) => bytes[i] === b)) throw new Error('PNG: неверная сигнатура файла');

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let header: Header | null = null;
  let palette: Uint8Array | null = null;
  let transparency: Uint8Array | null = null;
  const dataChunks: Uint8Array[] = [];

  let pos = SIGNATURE.length;
  while (pos + 8 <= bytes.length) {
    const length = view.getUint32(pos);
    const type = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8));
    const dataStart = pos + 8;
    const data = bytes.subarray(dataStart, dataStart + length);
    pos = dataStart + length + 4;

    if (type === 'IHDR') {
      const interlace = data[12];
      if (interlace !== 0) throw new Error('PNG: interlaced-изображения не поддерживаются');
      header = {
        width: view.getUint32(dataStart),
        height: view.getUint32(dataStart + 4),
        bitDepth: data[8]!,
        colorType: data[9]!,
      };
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      transparency = data;
    } else if (type === 'IDAT') {
      dataChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (!header) throw new Error('PNG: нет заголовка IHDR');
  const channels = CHANNELS[header.colorType];
  if (channels === undefined) throw new Error(`PNG: неизвестный тип цвета ${header.colorType}`);
  if (header.colorType === ColorType.Indexed && !palette) throw new Error('PNG: нет палитры PLTE');

  const bitsPerPixel = channels * header.bitDepth;
  const stride = Math.ceil((header.width * bitsPerPixel) / 8);
  const filterUnit = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const raw = unzlibSync(concat(dataChunks));
  const rows = unfilter(raw, stride, header.height, filterUnit);

  return toBitmap(rows, stride, header, channels, palette, transparency);
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

// Каждая строка в PNG начинается с байта фильтра; восстанавливаем исходные байты.
// Свой цикл на каждый фильтр: выбор фильтра внутри одного цикла замедляет
// загрузку фона 320×240 в QuickJS в несколько раз.
function unfilter(raw: Uint8Array, stride: number, height: number, unit: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const source = y * (stride + 1);
    const start = y * stride;
    const end = start + stride;
    // Запись в Uint8Array сама отбрасывает лишнее: сумма берётся по модулю 256.
    out.set(raw.subarray(source + 1, source + 1 + stride), start);

    const filter = raw[source];
    switch (filter) {
      case 0:
        break;
      case 1:
        for (let i = start + unit; i < end; i++) out[i] = out[i]! + out[i - unit]!;
        break;
      case 2:
        // Над первой строкой — нули.
        if (y > 0) for (let i = start; i < end; i++) out[i] = out[i]! + out[i - stride]!;
        break;
      case 3:
        for (let i = start; i < end; i++) {
          const left = i >= start + unit ? out[i - unit]! : 0;
          const up = y > 0 ? out[i - stride]! : 0;
          out[i] = out[i]! + Math.floor((left + up) / 2);
        }
        break;
      case 4:
        for (let i = start; i < end; i++) {
          const left = i >= start + unit ? out[i - unit]! : 0;
          const up = y > 0 ? out[i - stride]! : 0;
          const upLeft = y > 0 && i >= start + unit ? out[i - stride - unit]! : 0;
          out[i] = out[i]! + paeth(left, up, upLeft);
        }
        break;
      default:
        throw new Error(`PNG: неизвестный фильтр строки ${filter}`);
    }
  }
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function toBitmap(
  rows: Uint8Array<ArrayBuffer>,
  stride: number,
  { width, height, bitDepth, colorType }: Header,
  channels: number,
  palette: Uint8Array | null,
  transparency: Uint8Array | null,
): Bitmap {
  // Байты R, G, B, A уже лежат как в Color (см. graphics/color.ts).
  if (colorType === ColorType.Rgba && bitDepth === 8) return { width, height, pixels: new Uint32Array(rows.buffer) };

  const pixels = new Uint32Array(width * height);
  const maxValue = 2 ** bitDepth - 1;
  const to8 = (v: number) => Math.round((v * 255) / maxValue);

  const readSample = (rowStart: number, index: number): number => {
    if (bitDepth === 8) return rows[rowStart + index]!;
    if (bitDepth === 16) return (rows[rowStart + index * 2]! << 8) | rows[rowStart + index * 2 + 1]!;
    const bit = index * bitDepth;
    const byte = rows[rowStart + Math.floor(bit / 8)]!;
    const shift = 8 - bitDepth - (bit % 8);
    return (byte >> shift) & maxValue;
  };

  const transparentKey = (i: number) =>
    transparency && transparency.length >= (i + 1) * 2 ? (transparency[i * 2]! << 8) | transparency[i * 2 + 1]! : -1;

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    for (let x = 0; x < width; x++) {
      const s = x * channels;
      let color: number;

      switch (colorType) {
        case ColorType.Gray: {
          const v = readSample(rowStart, s);
          const g = to8(v);
          color = rgba(g, g, g, v === transparentKey(0) ? 0 : 255);
          break;
        }
        case ColorType.Rgb: {
          const r = readSample(rowStart, s);
          const g = readSample(rowStart, s + 1);
          const b = readSample(rowStart, s + 2);
          const isKey = r === transparentKey(0) && g === transparentKey(1) && b === transparentKey(2);
          color = rgba(to8(r), to8(g), to8(b), isKey ? 0 : 255);
          break;
        }
        case ColorType.Indexed: {
          const index = readSample(rowStart, s);
          const p = palette!;
          const alpha = transparency && index < transparency.length ? transparency[index]! : 255;
          color = rgba(p[index * 3] ?? 0, p[index * 3 + 1] ?? 0, p[index * 3 + 2] ?? 0, alpha);
          break;
        }
        case ColorType.GrayAlpha: {
          const g = to8(readSample(rowStart, s));
          color = rgba(g, g, g, to8(readSample(rowStart, s + 1)));
          break;
        }
        default: {
          color = rgba(
            to8(readSample(rowStart, s)),
            to8(readSample(rowStart, s + 1)),
            to8(readSample(rowStart, s + 2)),
            to8(readSample(rowStart, s + 3)),
          );
        }
      }
      pixels[y * width + x] = color;
    }
  }

  return { width, height, pixels };
}
