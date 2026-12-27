import type { Color } from "./color.ts";
import { CHAR_ADVANCE, GLYPH_COLUMNS, GLYPH_HEIGHT, GLYPH_WIDTH, LINE_HEIGHT, glyphOffset } from "./font.ts";
import type { FrameBuffer } from "./FrameBuffer.ts";
import { rasterizer } from "./Rasterizer.ts";
import type { Sprite } from "./Sprite.ts";

const QUESTION_MARK = 0x3f;
const NEWLINE = 0x0a;
const LINE_GAP = LINE_HEIGHT - GLYPH_HEIGHT;
const SPRITE_GAP = CHAR_ADVANCE - GLYPH_WIDTH;

/** Кусок текста своим цветом (без цвета — цветом, переданным в drawText) или спрайт внутри строки. */
export type TextSpan = { readonly text: string; readonly color?: Color } | { readonly sprite: Sprite };

export type RichText = readonly TextSpan[];

/** Простая строка или текст из кусков. */
export type TextContent = string | RichText;

/**
 * Рисует текст встроенным шрифтом. Поддерживает перевод строки. Неизвестные символы рисуются как '?'.
 * Для RichText `color` — цвет кусков, у которых нет своего.
 */
export function drawText(fb: FrameBuffer, x: number, y: number, text: TextContent, color: Color): void {
  drawTextShifted(fb, x, y, text, color, noShift);
}

/** Сдвиг символа или спрайта по вертикали; `advance` — его расстояние от начала строки, px. */
type VerticalShift = (advance: number) => number;

const noShift: VerticalShift = () => 0;

/** drawText, в котором каждый символ сдвинут по вертикали на целое число пикселей. */
export function drawTextShifted(
  fb: FrameBuffer,
  x: number,
  y: number,
  text: TextContent,
  color: Color,
  shift: VerticalShift,
): void {
  if (typeof text === "string") drawPlainText(fb, x, y, text, color, shift);
  else drawRichText(fb, x, y, text, color, shift);
}

function drawPlainText(
  fb: FrameBuffer,
  x: number,
  y: number,
  text: string,
  color: Color,
  shift: VerticalShift,
): void {
  const left = Math.floor(x);
  let cx = left;
  let cy = Math.floor(y);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === NEWLINE) {
      cx = left;
      cy += LINE_HEIGHT;
      continue;
    }
    drawGlyph(fb, glyphOrQuestion(code), cx, cy + shift(cx - left), color);
    cx += CHAR_ADVANCE;
  }
}

// Строка с высоким спрайтом выше обычной; глифы и спрайты центрируются по высоте своей строки.
function drawRichText(
  fb: FrameBuffer,
  x: number,
  y: number,
  text: RichText,
  color: Color,
  shift: VerticalShift,
): void {
  const { heights } = layoutLines(text);
  const left = Math.floor(x);
  let cx = left;
  let top = Math.floor(y);
  let line = 0;
  for (const span of text) {
    if ("sprite" in span) {
      const { sprite } = span;
      const spriteY = top + Math.floor((heights[line]! - sprite.height) / 2);
      fb.drawSprite(sprite, cx, spriteY + shift(cx - left));
      cx += sprite.width + SPRITE_GAP;
      continue;
    }
    const spanColor = span.color ?? color;
    for (let i = 0; i < span.text.length; i++) {
      const code = span.text.charCodeAt(i);
      if (code === NEWLINE) {
        top += heights[line]! + LINE_GAP;
        line++;
        cx = left;
        continue;
      }
      // Вверх, а не вниз: нижняя строка глифа пустая у всех заглавных, и так они по центру иконки.
      const glyphY = top + Math.ceil((heights[line]! - GLYPH_HEIGHT) / 2);
      drawGlyph(fb, glyphOrQuestion(code), cx, glyphY + shift(cx - left), spanColor);
      cx += CHAR_ADVANCE;
    }
  }
}

function glyphOrQuestion(code: number): number {
  const offset = glyphOffset(code);
  return offset >= 0 ? offset : glyphOffset(QUESTION_MARK);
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

export function drawTextCentered(
  fb: FrameBuffer,
  y: number,
  text: TextContent,
  color: Color,
  x = 0,
  width = fb.width,
): void {
  drawText(fb, x + Math.floor((width - measureText(text).width) / 2), y, text, color);
}

/** Текст, правый край которого — `right` (последний пиксель текста — `right - 1`). */
export function drawTextRight(fb: FrameBuffer, right: number, y: number, text: TextContent, color: Color): void {
  drawText(fb, right - measureText(text).width, y, text, color);
}

/** Размер текста в пикселях (для выравнивания). */
export function measureText(text: TextContent): { width: number; height: number } {
  if (typeof text === "string") {
    const lines = text.split("\n");
    const longest = Math.max(...lines.map((l) => l.length));
    return {
      width: longest > 0 ? longest * CHAR_ADVANCE - 1 : 0,
      height: lines.length * LINE_HEIGHT - 1,
    };
  }
  const { widths, heights } = layoutLines(text);
  const totalHeight = heights.reduce((sum, h) => sum + h, 0) + (heights.length - 1) * LINE_GAP;
  return { width: Math.max(...widths), height: totalHeight };
}

/** Ширина и высота каждой строки RichText. Высота строки — глиф или самый высокий спрайт в ней. */
function layoutLines(text: RichText): { widths: number[]; heights: number[] } {
  const widths: number[] = [];
  const heights: number[] = [];
  let advance = 0;
  let height = GLYPH_HEIGHT;
  const endLine = (): void => {
    widths.push(advance > 0 ? advance - SPRITE_GAP : 0);
    heights.push(height);
    advance = 0;
    height = GLYPH_HEIGHT;
  };
  for (const span of text) {
    if ("sprite" in span) {
      advance += span.sprite.width + SPRITE_GAP;
      height = Math.max(height, span.sprite.height);
      continue;
    }
    for (let i = 0; i < span.text.length; i++) {
      if (span.text.charCodeAt(i) === NEWLINE) endLine();
      else advance += CHAR_ADVANCE;
    }
  }
  endLine();
  return { widths, heights };
}

/**
 * Перенос по словам: строки не длиннее `maxChars` символов. Слово длиннее строки
 * остаётся целым на своей строке.
 */
export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
