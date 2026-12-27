import { drawTextCentered, SCREEN_WIDTH, type FrameBuffer, type Point, type TextContent } from 'age';
import { COINS, HINT, REEL } from '../palette.ts';
import { FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';

const TITLE_Y = FIELD_Y + 58;
const NOTE_Y = TITLE_Y + 18;
/** Под текстом итога: отсюда вылетает награда за точку. */
export const RESULT_CENTER: Point = { x: SCREEN_WIDTH / 2, y: NOTE_Y + 26 };

/** Итог поверх поля: точка пройдена, провалена или партия выиграна. Кнопку рисует сцена. */
export interface ResultMessage {
  readonly title: string;
  readonly note: TextContent;
}

export function drawResult(screen: FrameBuffer, { title, note }: ResultMessage): void {
  screen.fillRect(FIELD_X, FIELD_Y, FIELD_WIDTH, FIELD_HEIGHT, REEL);
  drawTextCentered(screen, TITLE_Y, title, COINS);
  drawTextCentered(screen, NOTE_Y, note, HINT);
}
