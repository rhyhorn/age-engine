import { BUTTON_ICON_SIZE, drawPanel, type FrameBuffer } from 'age';
import type { Card } from '../../cards/card.ts';
import type { Resources } from '../../resources.ts';
import { HAND_EDGE, HAND_FILL } from '../../palette.ts';
import { CARD_HEIGHT, CARD_LIFT, CARD_WIDTH, drawCard } from '../../ui/cardView.ts';
import {
  CARD_GAP,
  HAND_HEIGHT,
  HAND_WIDTH,
  HAND_X,
  HAND_Y,
  PILE_Y,
} from './layout.ts';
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
  const iconY = PILE_Y + Math.floor((PILE_CARD_HEIGHT - BUTTON_ICON_SIZE) / 2);
  const { L, R } = resources.buttonIcons;
  screen.drawSprite(L.normal, deckX + PILE_CARD_WIDTH + PILE_SPREAD + PILE_ICON_GAP, iconY);
  screen.drawSprite(R.normal, discardX - PILE_ICON_GAP - BUTTON_ICON_SIZE, iconY);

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
