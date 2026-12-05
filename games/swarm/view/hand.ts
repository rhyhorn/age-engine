import { drawPanel, drawText, measureText, type FrameBuffer } from 'age';
import { cardValue, type Card } from '../cards/card.ts';
import type { Resources } from '../resources.ts';
import { CARD_DISABLED_EDGE, CARD_DISABLED_TEXT, CARD_EDGE, CARD_VALUE, CARD_FILL, CARD_SELECTED, HAND_EDGE, HAND_FILL } from '../palette.ts';
import {
  CARD_GAP,
  CARD_HEIGHT,
  CARD_LIFT,
  CARD_WIDTH,
  HAND_HEIGHT,
  HAND_WIDTH,
  HAND_X,
  HAND_Y,
  PILE_Y,
} from './layout.ts';
import { drawButtonIcon, ICON_SIZE } from './endTurn.ts';
import { drawDeckPile, drawDiscardPile, PILE_CARD_HEIGHT, PILE_CARD_WIDTH } from './piles.ts';

export interface HandViewState {
  readonly cards: readonly Card[];
  /** Карта под курсором; `null` — курсор не в руке. */
  readonly selected: number | null;
  /** Выбранная карта уже разыгрывается (ждёт цель на поле). */
  readonly armed: boolean;
  /** Сколько очков действия осталось: карты дороже — тусклые. */
  readonly actionsLeft: number;
  readonly drawCount: number;
  readonly discardCount: number;
}

/** Отступ стопок колоды и сброса от края экрана. */
const PILE_INSET = 5;
/** Самая дальняя карта под верхней в стопке сдвинута на 2 px. */
const PILE_SPREAD = 2;
const PILE_ICON_GAP = 3;

export function drawHand(screen: FrameBuffer, resources: Resources, state: HandViewState): void {
  // Колода и сброс — по бокам от поля, чтобы вся полоса руки ушла под карты.
  const deckX = HAND_X + PILE_INSET;
  drawDeckPile(screen, deckX, PILE_Y, state.drawCount);
  const discardX = HAND_X + HAND_WIDTH - PILE_INSET - PILE_SPREAD - PILE_CARD_WIDTH;
  drawDiscardPile(screen, discardX, PILE_Y, state.discardCount);
  // Подсказки, какой кнопкой открыть окно стопки: L — у добора справа, R — у сброса слева.
  const iconY = PILE_Y + Math.floor((PILE_CARD_HEIGHT - ICON_SIZE) / 2);
  drawButtonIcon(screen, deckX + PILE_CARD_WIDTH + PILE_SPREAD + PILE_ICON_GAP, iconY, 'L', false);
  drawButtonIcon(screen, discardX - PILE_ICON_GAP - ICON_SIZE, iconY, 'R', false);

  drawPanel(screen, HAND_X, HAND_Y, HAND_WIDTH, HAND_HEIGHT, { borders: [HAND_EDGE], fill: HAND_FILL });
  // Карты лежат по центру полосы. Она рассчитана на `HAND_LIMIT` карт (`cards/deck.ts`).
  const count = state.cards.length;
  const rowWidth = count * CARD_WIDTH + (count - 1) * CARD_GAP;
  const left = HAND_X + Math.floor((HAND_WIDTH - rowWidth) / 2);
  const top = HAND_Y + Math.floor((HAND_HEIGHT - CARD_HEIGHT) / 2);
  state.cards.forEach((card, i) => {
    const x = left + i * (CARD_WIDTH + CARD_GAP);
    const isSelected = state.selected === i;
    const y = isSelected ? top - CARD_LIFT : top;
    drawCard(screen, resources, card, x, y, {
      selected: isSelected,
      armed: isSelected && state.armed,
      playable: card.cost <= state.actionsLeft,
    });
  });
}

export interface CardLook {
  /** Под курсором: золотая рамка. */
  readonly selected: boolean;
  /** Разыгрывается: двойная рамка. */
  readonly armed: boolean;
  /** Хватает очков действия; нет — рамка, картинка и числа тусклые. */
  readonly playable: boolean;
}

/** Где на карте 30×38 стоимость (молнии от левого верхнего угла), картинка и число (справа внизу). */
const COST_X = 3;
const COST_Y = 3;
/** Шаг молний: 5 штук по 4 px с зазором 1 — во всю ширину карты. */
const BOLT_STEP = 5;
const ART_Y = 11;
const VALUE_Y = 28;
const VALUE_RIGHT = 3;

/** Карта, как в руке: стоимость, картинка, число. Её же рисует окно стопки. */
export function drawCard(screen: FrameBuffer, resources: Resources, card: Card, x: number, y: number, look: CardLook): void {
  const { selected, armed, playable } = look;
  const edge = selected ? CARD_SELECTED : playable ? CARD_EDGE : CARD_DISABLED_EDGE;
  const borders = armed ? [edge, edge] : [edge];
  drawPanel(screen, x, y, CARD_WIDTH, CARD_HEIGHT, { borders, fill: CARD_FILL });

  const bolt = playable ? resources.bolt.normal : resources.bolt.dim;
  for (let i = 0; i < card.cost; i++) screen.drawSprite(bolt, x + COST_X + i * BOLT_STEP, y + COST_Y);

  const art = resources.cardArt[card.kind];
  const sprite = playable ? art.normal : art.dim;
  screen.drawSprite(sprite, x + Math.floor((CARD_WIDTH - sprite.width) / 2), y + ART_Y);

  const value = String(cardValue(card));
  const valueX = x + CARD_WIDTH - VALUE_RIGHT - measureText(value).width;
  drawText(screen, valueX, y + VALUE_Y, value, playable ? CARD_VALUE : CARD_DISABLED_TEXT);
}
