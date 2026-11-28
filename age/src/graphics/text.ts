import type { Color } from "./color.ts";
import { CHAR_ADVANCE, GLYPH_COLUMNS, GLYPH_HEIGHT, GLYPH_WIDTH, LINE_HEIGHT, glyphOffset } from "./font.ts";
import type { FrameBuffer } from "./FrameBuffer.ts";
import { rasterizer } from "./Rasterizer.ts";

const QUESTION_MARK = 0x3f;

/** Рисует текст встроенным шрифтом. Поддерживает перевод строки. Неизвестные символы рисуются как '?'. */
export function drawText(fb: FrameBuffer, x: number, y: number, text: string, color: Color): void {
  const left = Math.floor(x);
  let cx = left;
  let cy = Math.floor(y);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x0a) {
      cx = left;
      cy += LINE_HEIGHT;
      continue;
    }
    const offset = glyphOffset(code);
    drawGlyph(fb, offset >= 0 ? offset : glyphOffset(QUESTION_MARK), cx, cy, color);
    cx += CHAR_ADVANCE;
  }
}

// Пишет прямо в pixels, а обрезку по краям считает один раз на глиф:
// setPixel на каждую точку — заметная доля кадра в интерпретаторе (QuickJS).
function drawGlyph(fb: FrameBuffer, offset: number, x: number, y: number, color: Color): void {
  const colFrom = Math.max(0, -x);
  const colTo = Math.min(GLYPH_WIDTH, fb.width - x);
  const rowFrom = Math.max(0, -y);
  const rowTo = Math.min(GLYPH_HEIGHT, fb.height - y);
  if (colFrom >= colTo || rowFrom >= rowTo) return;

  const native = rasterizer();
  if (native) {
    native.glyph(fb.pixels, fb.width, GLYPH_COLUMNS, offset, x, y, colFrom, colTo, rowFrom, rowTo, color);
    return;
  }
  const pixels = fb.pixels;

  for (let col = colFrom; col < colTo; col++) {
    const bits = GLYPH_COLUMNS[offset + col]!;
    for (let row = rowFrom; row < rowTo; row++) {
      if (bits & (1 << row)) pixels[(y + row) * fb.width + x + col] = color;
    }
  }
}

export function drawTextCentered(fb: FrameBuffer, y: number, text: string, color: Color): void {
  const { width } = measureText(text);
  drawText(fb, Math.floor((fb.width - width) / 2), y, text, color);
}

/** Размер текста в пикселях (для выравнивания). */
export function measureText(text: string): { width: number; height: number } {
  const lines = text.split("\n");
  const longest = Math.max(...lines.map((l) => l.length));
  return {
    width: longest > 0 ? longest * CHAR_ADVANCE - 1 : 0,
    height: lines.length * LINE_HEIGHT - 1,
  };
}
