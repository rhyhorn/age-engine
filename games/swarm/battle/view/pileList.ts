import { BUTTON_ICON_SIZE, CHAR_ADVANCE, drawPanel, drawText, drawTextCentered, drawTextRight, measureText, SCREEN_HEIGHT, SCREEN_WIDTH, type FrameBuffer } from 'age';
import { CARD_NAMES, cardValue, type Card } from '../../cards/card.ts';
import {
  CARD_EDGE,
  CARD_FILL,
  CARD_SELECTED,
  CARD_VALUE,
  HAND_EDGE,
  HAND_FILL,
  SCROLL_THUMB,
  SCROLL_TRACK,
  TEXT_DIM,
  TEXT_LIGHT,
} from '../../palette.ts';
import type { Resources } from '../../resources.ts';
import { CARD_HEIGHT, CARD_WIDTH, drawCard } from '../../ui/cardView.ts';
import { cardInfo, drawInfoText } from '../../ui/infoText.ts';

export type PileKind = 'draw' | 'discard';

/** Что показать в окне стопки. Курсор и прокрутку ведёт сцена. */
export interface PileListState {
  readonly pile: PileKind;
  readonly cards: readonly Card[];
  readonly selected: number;
  /** Первая видимая строка. */
  readonly scroll: number;
}

const TITLES: Record<PileKind, string> = { draw: 'DRAW PILE', discard: 'DISCARD' };
/** Подсказка в шапке: окно закрывает B. */
const CLOSE_LABEL = 'CLOSE';

/** Окно поверх всего экрана: из-под него видна только узкая кайма игры. */
const INSET = 8;
const X = INSET;
const Y = INSET;
const WIDTH = SCREEN_WIDTH - INSET * 2;
const HEIGHT = SCREEN_HEIGHT - INSET * 2;
const PADDING = 4;
/** Шапка: между двойной рамкой окна и линией под шапкой иконка 11 px с отступом 2 px сверху и снизу. */
const HEADER_HEIGHT = 17;
const BODY_Y = Y + HEADER_HEIGHT + PADDING;
const BODY_HEIGHT = Y + HEIGHT - PADDING - BODY_Y;

/** Слева — список с полосой прокрутки, справа — карта под курсором подробно. */
const LIST_X = X + PADDING;
const LIST_WIDTH = 140;
const SCROLL_WIDTH = 4;
const SCROLL_X = LIST_X + LIST_WIDTH - SCROLL_WIDTH;
const ROW_WIDTH = SCROLL_X - 3 - LIST_X;
const ROW_HEIGHT = 18;
const ROW_STEP = ROW_HEIGHT + 2;
/** Сколько строк видно разом: дальше список прокручивается. */
export const PILE_LIST_ROWS = Math.floor((BODY_HEIGHT + 2) / ROW_STEP);

const DETAIL_X = LIST_X + LIST_WIDTH + PADDING;
const DETAIL_WIDTH = X + WIDTH - PADDING - DETAIL_X;
const DETAIL_CHARS = Math.floor((DETAIL_WIDTH - PADDING * 2 + 1) / CHAR_ADVANCE);

export function drawPileList(screen: FrameBuffer, resources: Resources, state: PileListState): void {
  drawPanel(screen, X, Y, WIDTH, HEIGHT, { borders: [HAND_EDGE, HAND_EDGE], fill: HAND_FILL });
  // Иконка 11 px по центру шапки, текст — на одной линии с её буквой.
  const iconY = Y + 4;
  const textY = iconY + 2;
  const title = TITLES[state.pile];
  drawText(screen, X + PADDING + 1, textY, title, CARD_SELECTED);
  drawText(screen, X + PADDING + 1 + measureText(title).width + CHAR_ADVANCE, textY, String(state.cards.length), TEXT_LIGHT);
  const closeRight = X + WIDTH - PADDING - 1;
  drawTextRight(screen, closeRight, textY, CLOSE_LABEL, TEXT_DIM);
  const closeX = closeRight - measureText(CLOSE_LABEL).width;
  screen.drawSprite(resources.buttonIcons.normal.b, closeX - 3 - BUTTON_ICON_SIZE, iconY);
  screen.fillRect(X + 2, Y + HEADER_HEIGHT, WIDTH - 4, 1, HAND_EDGE);

  drawPanel(screen, DETAIL_X, BODY_Y, DETAIL_WIDTH, BODY_HEIGHT, { borders: [HAND_EDGE], fill: HAND_FILL });
  const card = state.cards[state.selected];
  if (!card) {
    const text = 'EMPTY';
    drawTextCentered(screen, BODY_Y + 4, text, TEXT_DIM, LIST_X, LIST_WIDTH);
    return;
  }
  const last = Math.min(state.cards.length, state.scroll + PILE_LIST_ROWS);
  for (let i = state.scroll; i < last; i++) {
    drawRow(screen, state.cards[i]!, BODY_Y + (i - state.scroll) * ROW_STEP, i === state.selected);
  }
  drawScrollBar(screen, state.cards.length, state.scroll);
  drawDetail(screen, resources, card);
}

function drawRow(screen: FrameBuffer, card: Card, y: number, selected: boolean): void {
  drawPanel(screen, LIST_X, y, ROW_WIDTH, ROW_HEIGHT, { borders: [selected ? CARD_SELECTED : CARD_EDGE], fill: CARD_FILL });
  const textY = y + Math.floor((ROW_HEIGHT - 8) / 2);
  drawText(screen, LIST_X + 5, textY, CARD_NAMES[card.kind], TEXT_LIGHT);
  const value = cardValue(card);
  if (value !== null) drawTextRight(screen, LIST_X + ROW_WIDTH - 5, textY, String(value), CARD_VALUE);
}

/** Полоса прокрутки: ползунок — видимая часть списка; весь список виден — во всю высоту. */
function drawScrollBar(screen: FrameBuffer, count: number, scroll: number): void {
  screen.strokeRect(SCROLL_X, BODY_Y, SCROLL_WIDTH, BODY_HEIGHT, SCROLL_TRACK);
  const track = BODY_HEIGHT - 2;
  const hidden = count - PILE_LIST_ROWS;
  if (hidden <= 0) {
    screen.fillRect(SCROLL_X + 1, BODY_Y + 1, SCROLL_WIDTH - 2, track, SCROLL_THUMB);
    return;
  }
  const thumb = Math.max(6, Math.floor((track * PILE_LIST_ROWS) / count));
  const offset = Math.round(((track - thumb) * scroll) / hidden);
  screen.fillRect(SCROLL_X + 1, BODY_Y + 1 + offset, SCROLL_WIDTH - 2, thumb, SCROLL_THUMB);
}

/** Подробно: карта, как в руке, под ней название и описание. */
function drawDetail(screen: FrameBuffer, resources: Resources, card: Card): void {
  const cardY = BODY_Y + PADDING * 2;
  const cardX = DETAIL_X + Math.floor((DETAIL_WIDTH - CARD_WIDTH) / 2);
  drawCard(screen, resources, card, cardX, cardY, { selected: false, armed: false, playable: true });
  drawInfoText(screen, DETAIL_X + PADDING, cardY + CARD_HEIGHT + PADDING * 2, DETAIL_CHARS, cardInfo(card));
}
