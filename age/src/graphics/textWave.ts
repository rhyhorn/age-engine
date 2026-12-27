import type { Color } from './color.ts';
import type { FrameBuffer } from './FrameBuffer.ts';
import { drawTextShifted, type TextContent } from './text.ts';
import { FIXED_ONE, fixedSin, normalizeAngle } from './transform.ts';

/** Волна, бегущая по тексту слева направо: каждая буква плавно ходит вверх и вниз. */
export interface TextWave {
  /** На сколько пикселей буква отходит от своей строки вверх и вниз. */
  readonly amplitude: number;
  /** За сколько тиков буква проходит вверх, вниз и обратно. Больше 0. */
  readonly period: number;
  /** Расстояние между соседними гребнями, px. Больше 0. */
  readonly length: number;
}

export const DEFAULT_TEXT_WAVE: TextWave = {
  amplitude: 1,
  period: 64,
  length: 120,
};

/** Как drawText, но по буквам бежит волна; `ticks` — счётчик тиков игры или сцены. */
export function drawTextWave(
  fb: FrameBuffer,
  x: number,
  y: number,
  text: TextContent,
  color: Color,
  ticks: number,
  wave: Partial<TextWave> = {},
): void {
  const { amplitude, period, length } = { ...DEFAULT_TEXT_WAVE, ...wave };
  drawTextShifted(fb, x, y, text, color, (advance) => {
    const angle = normalizeAngle((advance / length - ticks / period) * 360);
    return Math.round((amplitude * fixedSin(angle)) / FIXED_ONE);
  });
}
