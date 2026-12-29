import { BUTTON_ICON_SIZE, CHAR_ADVANCE, drawPanel, drawText, drawTextCentered, drawTextRight, measureText, SCREEN_HEIGHT, SCREEN_WIDTH, type FrameBuffer } from 'age';
import type { Card } from '../../entities/card.ts';
import { BACKGROUND, CARD_SELECTED, HAND_EDGE, HAND_FILL, TEXT_DIM, TEXT_LIGHT, VICTORY_EDGE, VICTORY_TITLE } from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { CARD_HEIGHT, CARD_LIFT, CARD_WIDTH, drawCard } from '../../ui/cardView.ts';
import { cardInfo, drawInfoText } from '../../ui/infoText.ts';

/** Что показать на экране награды. Курсор ведёт сцена. */
export interface RewardState {
  readonly choices: readonly Card[];
  readonly selected: number;
  /** Сколько карт в колоде забега сейчас, без награды. */
  readonly deckSize: number;
}

const INSET = 8;
const X = INSET;
const Y = INSET;
const WIDTH = SCREEN_WIDTH - INSET * 2;
const HEIGHT = SCREEN_HEIGHT - INSET * 2;
const PADDING = 4;

const TITLE_Y = Y + 10;
const SUBTITLE_Y = TITLE_Y + 14;
/** Карты в ряд по центру; под курсором приподнята, как в руке. */
const CARDS_Y = SUBTITLE_Y + 22;
const CARD_GAP = 16;

/** Описание карты под курсором — в рамке под рядом карт. */
const INFO_X = X + 24;
const INFO_Y = CARDS_Y + CARD_HEIGHT + 12;
const INFO_WIDTH = WIDTH - 48;
const INFO_HEIGHT = 72;
const INFO_CHARS = Math.floor((INFO_WIDTH - PADDING * 2 + 1) / CHAR_ADVANCE);

/** Нижняя строка: слева размер колоды, справа подсказка «A TAKE». */
const FOOTER_ICON_Y = Y + HEIGHT - PADDING - 2 - BUTTON_ICON_SIZE;
const FOOTER_TEXT_Y = FOOTER_ICON_Y + 2;
const TAKE_LABEL = 'TAKE';

export function drawReward(screen: FrameBuffer, resources: Resources, state: RewardState): void {
  screen.clear(BACKGROUND);
  drawPanel(screen, X, Y, WIDTH, HEIGHT, { borders: [VICTORY_EDGE, HAND_FILL, VICTORY_EDGE], fill: HAND_FILL });
  drawTextCentered(screen, TITLE_Y, 'VICTORY', VICTORY_TITLE, X, WIDTH);
  drawTextCentered(screen, SUBTITLE_Y, 'CHOOSE A CARD FOR YOUR DECK', TEXT_LIGHT, X, WIDTH);

  const count = state.choices.length;
  const rowWidth = count * CARD_WIDTH + (count - 1) * CARD_GAP;
  const rowX = X + Math.floor((WIDTH - rowWidth) / 2);
  state.choices.forEach((card, i) => {
    const selected = i === state.selected;
    const y = selected ? CARDS_Y - CARD_LIFT : CARDS_Y;
    drawCard(screen, resources, card, rowX + i * (CARD_WIDTH + CARD_GAP), y, { selected, armed: false, playable: true });
  });

  drawPanel(screen, INFO_X, INFO_Y, INFO_WIDTH, INFO_HEIGHT, { borders: [HAND_EDGE], fill: HAND_FILL });
  const card = state.choices[state.selected];
  if (card) drawInfoText(screen, INFO_X + PADDING, INFO_Y + PADDING, INFO_CHARS, cardInfo(card));

  drawText(screen, X + PADDING + 1, FOOTER_TEXT_Y, `DECK ${state.deckSize} CARDS`, TEXT_DIM);
  const takeRight = X + WIDTH - PADDING - 1;
  drawTextRight(screen, takeRight, FOOTER_TEXT_Y, TAKE_LABEL, CARD_SELECTED);
  const takeX = takeRight - measureText(TAKE_LABEL).width;
  screen.drawSprite(resources.buttonIcons.normal.a, takeX - 3 - BUTTON_ICON_SIZE, FOOTER_ICON_Y);
}
