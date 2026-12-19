import { CHAR_ADVANCE, drawPanel, type FrameBuffer } from 'age';
import { enemyDescription, enemyType, type Enemy } from '../../enemies/enemy.ts';
import { HAND_EDGE, HAND_FILL } from '../../palette.ts';
import { drawInfoText, type InfoText } from '../../ui/infoText.ts';
import { INFO_HEIGHT, INFO_WIDTH, INFO_X, INFO_Y } from './layout.ts';

const PADDING = 4;
const MAX_CHARS = Math.floor((INFO_WIDTH - PADDING * 2 + 1) / CHAR_ADVANCE);

export function enemyInfo(enemy: Enemy): InfoText {
  return { title: enemyType(enemy).name, text: enemyDescription(enemy) };
}

/** Блок описания справа от поля: карта под курсором или враг в клетке под курсором; `null` — пустой. */
export function drawInfo(screen: FrameBuffer, info: InfoText | null): void {
  drawPanel(screen, INFO_X, INFO_Y, INFO_WIDTH, INFO_HEIGHT, { borders: [HAND_EDGE], fill: HAND_FILL });
  if (info) drawInfoText(screen, INFO_X + PADDING, INFO_Y + PADDING, MAX_CHARS, info);
}
