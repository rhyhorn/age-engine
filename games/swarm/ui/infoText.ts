import { drawText, LINE_HEIGHT, wrapText, type FrameBuffer, type RichText } from 'age';
import { CARD_NAMES, cardDescription, cardValue, type Card } from '../entities/card.ts';
import { CARD_SELECTED, CARD_VALUE, TEXT_LIGHT } from '../palette.ts';

/** Что показать в блоке описания: заголовок золотом и текст с переносом по словам. */
export interface InfoText {
  readonly title: string;
  readonly text: string;
}

export function cardInfo(card: Card): InfoText {
  const value = cardValue(card);
  const title = value === null ? CARD_NAMES[card.kind] : `${CARD_NAMES[card.kind]} ${value}`;
  return { title, text: cardDescription(card) };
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
