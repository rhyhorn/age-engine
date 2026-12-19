import { drawPanel, drawTextRight, type FrameBuffer } from 'age';
import { cardValue, type Card } from '../cards/card.ts';
import { CARD_DISABLED_EDGE, CARD_DISABLED_TEXT, CARD_EDGE, CARD_FILL, CARD_SELECTED, CARD_VALUE } from '../palette.ts';
import type { Resources } from '../resources.ts';

export const CARD_WIDTH = 30;
export const CARD_HEIGHT = 38;
/** На сколько поднимается выбранная карта. */
export const CARD_LIFT = 2;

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

/** Карта: стоимость, картинка, число. Так она выглядит в руке, в окне стопки и на экране награды. */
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

  const value = cardValue(card);
  if (value === null) return;
  drawTextRight(screen, x + CARD_WIDTH - VALUE_RIGHT, y + VALUE_Y, String(value), playable ? CARD_VALUE : CARD_DISABLED_TEXT);
}
