import { drawPanel, drawText, measureText, type Color, type FrameBuffer } from 'age';
import {
  DEFEAT_EDGE,
  DEFEAT_FILL,
  DEFEAT_TITLE,
  TEXT_DIM,
  TEXT_LIGHT,
  VICTORY_EDGE,
  VICTORY_FILL,
  VICTORY_TITLE,
} from '../palette.ts';
import { FIELD_HEIGHT, FIELD_WIDTH, FIELD_X, FIELD_Y } from './layout.ts';

const WIDTH = 120;
const HEIGHT = 52;

const RESULTS = {
  won: { title: 'VICTORY', text: 'SWARM DESTROYED', edge: VICTORY_EDGE, fill: VICTORY_FILL, titleColor: VICTORY_TITLE },
  lost: { title: 'GAME OVER', text: 'FEAR TOOK OVER', edge: DEFEAT_EDGE, fill: DEFEAT_FILL, titleColor: DEFEAT_TITLE },
};

export type BattleResult = keyof typeof RESULTS;

/** Итог боя: панель поверх поля. */
export function drawResult(screen: FrameBuffer, result: BattleResult): void {
  const { title, text, edge, fill, titleColor } = RESULTS[result];
  const x = FIELD_X + Math.floor((FIELD_WIDTH - WIDTH) / 2);
  const y = FIELD_Y + Math.floor((FIELD_HEIGHT - HEIGHT) / 2);
  drawPanel(screen, x, y, WIDTH, HEIGHT, { borders: [edge, fill, edge], fill });
  drawCentered(screen, x, y + 8, title, titleColor);
  drawCentered(screen, x, y + 21, text, TEXT_LIGHT);
  drawCentered(screen, x, y + 35, 'A - RESTART', TEXT_DIM);
}

function drawCentered(screen: FrameBuffer, x: number, y: number, text: string, color: Color): void {
  drawText(screen, x + Math.floor((WIDTH - measureText(text).width) / 2), y, text, color);
}
