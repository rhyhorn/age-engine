import { drawText, type FrameBuffer } from 'age';
import {
  BUTTON_ICON,
  BUTTON_ICON_HELD,
  BUTTON_LETTER,
  BUTTON_LETTER_HELD,
  HOLD_BAR_EDGE,
  HOLD_BAR_FILL,
  TEXT_DIM,
  TEXT_LIGHT,
} from '../palette.ts';
import { END_TURN_WIDTH, END_TURN_X, END_TURN_Y } from './layout.ts';

/** Круглая кнопка 11×11: ширина каждой строки круга. */
const ICON_ROWS = [5, 9, 9, 11, 11, 11, 11, 11, 9, 9, 5];
export const ICON_SIZE = ICON_ROWS.length;
const LABEL = 'END';
const LABEL_X = END_TURN_X + ICON_SIZE + 3;
const BAR_WIDTH = END_TURN_X + END_TURN_WIDTH - LABEL_X;
const BAR_HEIGHT = 4;

/** Иконка кнопки Y, подпись и полоса удержания; `progress` — от 0 до 1. */
export function drawEndTurn(screen: FrameBuffer, progress: number): void {
  const held = progress > 0;
  drawButtonIcon(screen, END_TURN_X, END_TURN_Y, 'Y', held);
  drawText(screen, LABEL_X, END_TURN_Y, LABEL, held ? TEXT_LIGHT : TEXT_DIM);

  const barY = END_TURN_Y + 9;
  screen.strokeRect(LABEL_X, barY, BAR_WIDTH, BAR_HEIGHT, HOLD_BAR_EDGE);
  const filled = Math.floor((BAR_WIDTH - 2) * Math.min(progress, 1));
  screen.fillRect(LABEL_X + 1, barY + 1, filled, BAR_HEIGHT - 2, HOLD_BAR_FILL);
}

/** Круглая иконка кнопки консоли с буквой; `held` — кнопку держат. */
export function drawButtonIcon(screen: FrameBuffer, x: number, y: number, letter: string, held: boolean): void {
  const color = held ? BUTTON_ICON_HELD : BUTTON_ICON;
  ICON_ROWS.forEach((width, row) => {
    screen.fillRect(x + (ICON_SIZE - width) / 2, y + row, width, 1, color);
  });
  drawText(screen, x + 3, y + 2, letter, held ? BUTTON_LETTER_HELD : BUTTON_LETTER);
}
