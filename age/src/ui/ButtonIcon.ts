import type { Color } from '../graphics/color.ts';
import { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { Sprite } from '../graphics/Sprite.ts';
import { drawText } from '../graphics/text.ts';

export interface ButtonIconStyle {
  /** Круг. */
  readonly fill: Color;
  readonly letter: Color;
}

/** Ширина каждой строки круга 11×11. */
const CIRCLE_ROWS = [5, 9, 9, 11, 11, 11, 11, 11, 9, 9, 5];
export const BUTTON_ICON_SIZE = CIRCLE_ROWS.length;
// Заглавная буква шрифта — 5×7 в верхней части глифа 5×8: так она по центру круга.
const LETTER_X = 3;
const LETTER_Y = 2;

/** Круглая иконка кнопки консоли 11×11 с буквой: подсказки «A — выбрать», «B — закрыть». */
export function buttonIcon(letter: string, style: ButtonIconStyle): Sprite {
  if (letter.length !== 1) throw new Error(`buttonIcon: нужна одна буква, а не «${letter}»`);
  const image = new FrameBuffer(BUTTON_ICON_SIZE, BUTTON_ICON_SIZE);
  CIRCLE_ROWS.forEach((width, row) => {
    image.fillRect((BUTTON_ICON_SIZE - width) / 2, row, width, 1, style.fill);
  });
  drawText(image, LETTER_X, LETTER_Y, letter, style.letter);
  return new Sprite(image);
}
