import type { CounterChange, CounterEffect } from '../animation/CounterEffect.ts';
import type { Color } from '../graphics/color.ts';
import type { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { drawText, measureText, type TextContent } from '../graphics/text.ts';

type ChangeColors = Readonly<Record<CounterChange, Color>>;

export interface CounterStyle {
  /** Цвет числа без подсветки. */
  readonly color: Color;
  /** Цвет числа, подсвеченного прибавкой или потерей. */
  readonly flash: ChangeColors;
  /** Цвет надписи «+N» и «-N»; по умолчанию — `flash`. */
  readonly delta?: ChangeColors;
  /** Промежуток между числом и надписью; по умолчанию 3. */
  readonly gap?: number;
  /** Число стоит на месте: не подпрыгивает при прибавке и не дрожит при потере. */
  readonly still?: boolean;
}

/**
 * Число счётчика, его подсветка и надпись «+N» / «-N» справа. `text` — что написать вместо самого числа,
 * например «5/9».
 */
export function drawCounter(
  screen: FrameBuffer,
  x: number,
  y: number,
  counter: CounterEffect,
  style: CounterStyle,
  text: TextContent = String(counter.shown),
): void {
  const { color, flash, delta = flash, gap = 3, still = false } = style;
  const textX = still ? x : x + counter.shakeX;
  const textY = still ? y : y + counter.jumpY;
  drawText(screen, textX, textY, text, counter.flash ? flash[counter.flash] : color);

  const label = counter.deltaLabel;
  if (label) drawText(screen, x + measureText(text).width + gap, y + label.offsetY, label.text, delta[label.kind]);
}
