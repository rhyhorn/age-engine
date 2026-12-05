import { drawText, measureText, type Color, type FrameBuffer } from 'age';
import {
  PILE_BACK_EDGE,
  PILE_BACK_FILL,
  PILE_BACK_INNER,
  PILE_EMPTY,
  PILE_FACE_EDGE,
  PILE_FACE_FILL,
  PILE_FACE_TEXT,
  TEXT_LIGHT,
} from '../palette.ts';

/** Карта стопки: число карт помещается на ней целиком, даже двузначное. */
export const PILE_CARD_WIDTH = 15;
export const PILE_CARD_HEIGHT = 20;
/** Сколько карт стопки видно под верхней: стопка «толще», когда карт больше. */
const MAX_UNDER = 2;

/** Как стопка выглядит: колода — рубашкой вверх, сброс — лицом и веером. */
interface PileLook {
  readonly edge: Color;
  readonly fill: Color;
  readonly inner: Color | null;
  readonly text: Color;
  /** Сдвиг каждой следующей карты под верхней. */
  readonly under: readonly { readonly dx: number; readonly dy: number }[];
}

const DECK_LOOK: PileLook = {
  edge: PILE_BACK_EDGE,
  fill: PILE_BACK_FILL,
  inner: PILE_BACK_INNER,
  text: TEXT_LIGHT,
  under: [
    { dx: 1, dy: 1 },
    { dx: 2, dy: 2 },
  ],
};

const DISCARD_LOOK: PileLook = {
  edge: PILE_FACE_EDGE,
  fill: PILE_FACE_FILL,
  inner: null,
  text: PILE_FACE_TEXT,
  under: [
    { dx: -2, dy: 1 },
    { dx: 2, dy: 2 },
  ],
};

/** Колода: `(x, y)` — левый верхний угол верхней карты. */
export function drawDeckPile(screen: FrameBuffer, x: number, y: number, count: number): void {
  drawPile(screen, x, y, count, DECK_LOOK);
}

export function drawDiscardPile(screen: FrameBuffer, x: number, y: number, count: number): void {
  drawPile(screen, x, y, count, DISCARD_LOOK);
}

function drawPile(screen: FrameBuffer, x: number, y: number, count: number, look: PileLook): void {
  if (count === 0) {
    screen.strokeRect(x, y, PILE_CARD_WIDTH, PILE_CARD_HEIGHT, PILE_EMPTY);
    drawNumber(screen, x, y, count, PILE_EMPTY);
    return;
  }
  const under = Math.min(count - 1, MAX_UNDER);
  for (let i = under - 1; i >= 0; i--) {
    const offset = look.under[i]!;
    drawCard(screen, x + offset.dx, y + offset.dy, look);
  }
  drawCard(screen, x, y, look);
  drawNumber(screen, x, y, count, look.text);
}

function drawCard(screen: FrameBuffer, x: number, y: number, look: PileLook): void {
  screen.fillRect(x, y, PILE_CARD_WIDTH, PILE_CARD_HEIGHT, look.fill);
  screen.strokeRect(x, y, PILE_CARD_WIDTH, PILE_CARD_HEIGHT, look.edge);
  if (look.inner !== null) screen.strokeRect(x + 2, y + 2, PILE_CARD_WIDTH - 4, PILE_CARD_HEIGHT - 4, look.inner);
}

function drawNumber(screen: FrameBuffer, x: number, y: number, count: number, color: Color): void {
  const text = String(count);
  const { width, height } = measureText(text);
  drawText(screen, x + Math.ceil((PILE_CARD_WIDTH - width) / 2), y + Math.floor((PILE_CARD_HEIGHT - height) / 2) + 1, text, color);
}
