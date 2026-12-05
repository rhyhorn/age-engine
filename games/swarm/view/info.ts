import { CHAR_ADVANCE, drawPanel, drawText, LINE_HEIGHT, wrapText, type FrameBuffer, type RichText } from 'age';
import { enemyDescription, type Enemy } from '../battle/battle.ts';
import { CARD_NAMES, cardDescription, cardValue, type Card } from '../cards/card.ts';
import { CARD_SELECTED, CARD_VALUE, HAND_EDGE, HAND_FILL, TEXT_LIGHT } from '../palette.ts';
import { INFO_HEIGHT, INFO_WIDTH, INFO_X, INFO_Y } from './layout.ts';

const PADDING = 4;
const MAX_CHARS = Math.floor((INFO_WIDTH - PADDING * 2 + 1) / CHAR_ADVANCE);

/** Что показать в блоке описания: заголовок золотом и текст с переносом по словам. */
export interface InfoText {
  readonly title: string;
  readonly text: string;
}

export function cardInfo(card: Card): InfoText {
  return { title: `${CARD_NAMES[card.kind]} ${cardValue(card)}`, text: cardDescription(card) };
}

export function enemyInfo(enemy: Enemy): InfoText {
  return { title: 'ENEMY', text: enemyDescription(enemy) };
}

/** Блок описания: карта под курсором или враг в клетке под курсором; `null` — пустой. */
export function drawInfo(screen: FrameBuffer, info: InfoText | null): void {
  drawPanel(screen, INFO_X, INFO_Y, INFO_WIDTH, INFO_HEIGHT, { borders: [HAND_EDGE], fill: HAND_FILL });
  if (info) drawInfoText(screen, INFO_X + PADDING, INFO_Y + PADDING, MAX_CHARS, info);
}

/** Заголовок золотом, через строку — текст с переносом по словам до `maxChars` символов. */
export function drawInfoText(screen: FrameBuffer, x: number, y: number, maxChars: number, info: InfoText): void {
  drawText(screen, x, y, info.title, CARD_SELECTED);
  let lineY = y + LINE_HEIGHT * 2;
  for (const line of wrapText(info.text, maxChars)) {
    drawText(screen, x, lineY, highlightNumbers(line), TEXT_LIGHT);
    lineY += LINE_HEIGHT;
  }
}

/** Числа в описании — дальность, урон, страх — выделяются цветом, как число на самой карте. */
function highlightNumbers(line: string): RichText {
  return line
    .split(/(\d+)/)
    .filter((part) => part !== '')
    .map((part) => (/^\d+$/.test(part) ? { text: part, color: CARD_VALUE } : { text: part }));
}
