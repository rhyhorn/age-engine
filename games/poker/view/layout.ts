import type { Point } from 'age';

/** Места за столом на экране. Место 0 — игрок внизу, дальше по часовой: слева, сверху, справа. */
export const HUMAN_SEAT = 0;
export const SEAT_COUNT = 4;

export const PANEL_WIDTH = 80;
export const PANEL_HEIGHT = 46;

/** Ставка рядом с местом: точка и как выравнивать текст относительно неё. */
export interface BetSpot extends Point {
  readonly align: 'left' | 'center' | 'right';
}

export interface BotSeatLayout {
  readonly panel: Point;
  readonly bet: BetSpot;
}

export const BOT_SEATS: Readonly<Record<number, BotSeatLayout>> = {
  1: { panel: { x: 2, y: 66 }, bet: { x: 4, y: 116, align: 'left' } },
  2: { panel: { x: 120, y: 2 }, bet: { x: 160, y: 52, align: 'center' } },
  3: { panel: { x: 238, y: 66 }, bet: { x: 316, y: 116, align: 'right' } },
};

// Внутри панели бота.
export const PANEL_NAME = { x: 5, y: 4 };
export const PANEL_STACK = { x: 5, y: 13 };
export const PANEL_CARDS = { x: 5, y: 22, gap: 2 };
export const PANEL_ACTION = { x: 42, y: 30 };
export const PANEL_DEALER = { x: 67, y: 4 };

export const BOARD = { y: 82, gap: 3, slots: 5 };
export const POT_Y = 69;
export const MESSAGE_Y = 124;

export const HUMAN = {
  bet: { x: 160, y: 135, align: 'center' } as BetSpot,
  cardsY: 146,
  cardGap: 3,
  nameX: 64,
  nameY: 150,
  dealer: { x: 116, y: 148 },
  actionX: 196,
  actionY: 160,
  handY: 186,
};

export const ACTION_BAR = { y: 200, height: 16, buttonWidth: 76, gap: 4 };
export const HINT_Y = 224;

/** Откуда к выигравшим летят фишки: банк над бордом. */
export const POT_POINT: Point = { x: 160, y: POT_Y + 4 };

/** Откуда вылетают розданные карты: центр стола. */
export const DECK_POINT: Point = { x: 147, y: 92 };
