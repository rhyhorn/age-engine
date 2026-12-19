import type { Color } from '../graphics/color.ts';
import { FrameBuffer } from '../graphics/FrameBuffer.ts';
import { Sprite } from '../graphics/Sprite.ts';
import { drawText, measureText } from '../graphics/text.ts';

export interface ButtonIconStyle {
  /** Тело кнопки. */
  readonly fill: Color;
  /** Буква, слово или стрелки на ней. */
  readonly letter: Color;
}

type Arrow = 'up' | 'down' | 'left' | 'right';

/** Кнопки консоли; `dpad` — крестовина целиком, `horizontal` и `vertical` — пары её направлений. */
export type ButtonIconName =
  | 'a' | 'b' | 'x' | 'y' | 'l' | 'r' | 'start' | 'select'
  | 'dpad' | 'horizontal' | 'vertical' | Arrow;

export type ButtonIcons = Readonly<Record<ButtonIconName, Sprite>>;

/** Высота всех иконок; ширина такая же, кроме Start и Select — они шире. */
export const BUTTON_ICON_SIZE = 11;

/** Ширина каждой строки круга. */
const CIRCLE_ROWS = [5, 9, 9, 11, 11, 11, 11, 11, 9, 9, 5];
// Заглавная буква шрифта — 5×7 в верхней части глифа 5×8: так она по центру иконки.
const LETTER_X = 3;
const LETTER_Y = 2;

/** Прямоугольники стрелки на луче крестовины: остриё и основание. */
const ARROWS: Record<Arrow, readonly (readonly [x: number, y: number, width: number, height: number])[]> = {
  up: [[5, 1, 1, 1], [4, 2, 3, 1]],
  down: [[5, 9, 1, 1], [4, 8, 3, 1]],
  left: [[1, 5, 1, 1], [2, 4, 1, 3]],
  right: [[9, 5, 1, 1], [8, 4, 1, 3]],
};

/** Иконки всех кнопок консоли в цветах игры. Имена подходят для разметки `richText`: `{@a}`, `{@start}`. */
export function buttonIcons(style: ButtonIconStyle): ButtonIcons {
  return {
    a: roundIcon('A', style),
    b: roundIcon('B', style),
    x: roundIcon('X', style),
    y: roundIcon('Y', style),
    l: wideIcon('L', style),
    r: wideIcon('R', style),
    start: wideIcon('START', style),
    select: wideIcon('SELECT', style),
    dpad: dpadIcon(['up', 'down', 'left', 'right'], style),
    horizontal: dpadIcon(['left', 'right'], style),
    vertical: dpadIcon(['up', 'down'], style),
    up: dpadIcon(['up'], style),
    down: dpadIcon(['down'], style),
    left: dpadIcon(['left'], style),
    right: dpadIcon(['right'], style),
  };
}

function roundIcon(letter: string, style: ButtonIconStyle): Sprite {
  const image = new FrameBuffer(BUTTON_ICON_SIZE, BUTTON_ICON_SIZE);
  CIRCLE_ROWS.forEach((width, row) => {
    image.fillRect((BUTTON_ICON_SIZE - width) / 2, row, width, 1, style.fill);
  });
  drawText(image, LETTER_X, LETTER_Y, letter, style.letter);
  return new Sprite(image);
}

/** Плоская кнопка со скруглёнными углами: L, R, Start, Select. */
function wideIcon(label: string, style: ButtonIconStyle): Sprite {
  const width = measureText(label).width + LETTER_X * 2;
  const image = new FrameBuffer(width, BUTTON_ICON_SIZE);
  image.fillRect(1, 1, width - 2, BUTTON_ICON_SIZE - 2, style.fill);
  image.fillRect(0, 2, width, BUTTON_ICON_SIZE - 4, style.fill);
  drawText(image, LETTER_X, LETTER_Y, label, style.letter);
  return new Sprite(image);
}

/** Крестовина, на которой стрелками отмечены нужные направления. */
function dpadIcon(arrows: readonly Arrow[], style: ButtonIconStyle): Sprite {
  const image = new FrameBuffer(BUTTON_ICON_SIZE, BUTTON_ICON_SIZE);
  image.fillRect(3, 0, 5, BUTTON_ICON_SIZE, style.fill);
  image.fillRect(0, 3, BUTTON_ICON_SIZE, 5, style.fill);
  for (const [x, y, width, height] of arrows.flatMap((arrow) => ARROWS[arrow])) {
    image.fillRect(x, y, width, height, style.letter);
  }
  return new Sprite(image);
}
