import type { Color } from "./color.ts";
import { CHAR_ADVANCE, GLYPH_HEIGHT, GLYPH_WIDTH, LINE_HEIGHT, glyphColumns } from "./font.ts";
import type { FrameBuffer } from "./FrameBuffer.ts";

const QUESTION_MARK = 0x3f;

/** Рисует текст встроенным шрифтом. Поддерживает перевод строки. Неизвестные символы рисуются как '?'. */
export function drawText(fb: FrameBuffer, x: number, y: number, text: string, color: Color): void {
  let cx = x;
  let cy = y;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x0a) {
      cx = x;
      cy += LINE_HEIGHT;
      continue;
    }
    const cols = glyphColumns(code) ?? glyphColumns(QUESTION_MARK)!;
    for (let col = 0; col < GLYPH_WIDTH; col++) {
      const bits = cols[col]!;
      for (let row = 0; row < GLYPH_HEIGHT; row++) {
        if (bits & (1 << row)) fb.setPixel(cx + col, cy + row, color);
      }
    }
    cx += CHAR_ADVANCE;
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
