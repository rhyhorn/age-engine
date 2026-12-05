import { rgb } from 'age';

export const BACKGROUND = rgb(11, 10, 13);

export const SIDEBAR_EDGE = rgb(10, 8, 12);
export const SIDEBAR_TRIM = rgb(92, 74, 110);
export const SIDEBAR_FILL = rgb(34, 28, 42);
export const SIDEBAR_HIGHLIGHT = rgb(52, 44, 62);

export const ROW_CURSOR = rgb(255, 210, 90);
export const ROW_CURSOR_SHADOW = rgb(120, 84, 30);
/** Ступени пульсации рамки выбранного ряда: от тусклого золота к почти белому. */
export const ROW_PULSE = [
  rgb(90, 62, 22),
  rgb(120, 84, 30),
  rgb(170, 125, 45),
  rgb(220, 170, 70),
  rgb(255, 210, 90),
  rgb(255, 238, 170),
] as const;

export const CHANCE_PLATE = rgb(26, 29, 33);
/** Уголки клетки, которую описывает подсказка. */
export const CELL_CORNER = rgb(244, 236, 214);
export const CHANCE_EDGE = rgb(10, 9, 12);
export const CHANCE_TEXT = rgb(232, 226, 212);

export const BADGE_DARK = rgb(70, 72, 78);
export const BADGE_LIGHT = rgb(232, 226, 212);
export const BADGE_DEATH = rgb(20, 18, 22);
export const BADGE_EDGE = rgb(10, 9, 12);
export const TEXT_LIGHT = rgb(232, 226, 212);
export const TEXT_DARK = rgb(26, 29, 33);
export const TEXT_DIM = rgb(150, 140, 160);
export const VICTORY_TITLE = rgb(242, 193, 78);

export const PORTRAIT_FILL = rgb(18, 15, 24);
export const HEALTH_TEXT = rgb(244, 227, 193);
export const HEALTH_GAIN = rgb(140, 230, 120);
export const HEALTH_LOSS = rgb(255, 72, 72);
export const ATTACK_TEXT = rgb(224, 90, 90);
export const MAGIC_TEXT = rgb(90, 141, 224);
export const ATTACK_GAIN = rgb(255, 170, 160);
export const MAGIC_GAIN = rgb(170, 210, 255);
export const GOLD_TEXT = rgb(242, 193, 78);
export const GOLD_FLASH = rgb(255, 248, 200);

export const CLEARED_SHADE = rgb(0, 0, 0);

export const DEATH_TITLE = rgb(224, 90, 90);

export const BOOK_COVER = rgb(110, 58, 40);
export const BOOK_PAGE = rgb(232, 220, 192);
export const BOOK_PAGE_SHADE = rgb(204, 188, 150);
export const BOOK_TEXT = rgb(59, 50, 38);
export const BOOK_TEXT_ZERO = rgb(150, 132, 100);

export const SLOT_FILL = rgb(43, 48, 54);
export const SLOT_LOCKED = rgb(17, 19, 22);
/** Фон слота с предметом, который сейчас нельзя использовать. */
export const SLOT_DISABLED = rgb(74, 32, 36);
export const AIM_BRIGHT = rgb(255, 106, 77);
export const AIM_DIM = rgb(150, 50, 40);

export const HINT_FILL = rgb(17, 19, 22);
export const HINT_BORDER = rgb(201, 162, 74);

export const GUM_FILL = rgb(122, 59, 68);
export const GUM_DARK = rgb(74, 31, 38);
export const DEBUFF_RED = rgb(200, 50, 60);

export const CARD_FILL = rgb(28, 26, 20);
export const CARD_BORDER = rgb(92, 84, 64);
export const SHOP_GOLD = rgb(232, 196, 106);
export const PREVIEW_TEXT = rgb(244, 236, 214);
export const NOTE_TEXT = rgb(224, 90, 90);

/** Цвета мелкого шрифта подсказки: шрифт рисует глифы в каждом из них заранее. */
export const HINT_COLORS = {
  light: PREVIEW_TEXT,
  gold: HINT_BORDER,
  red: NOTE_TEXT,
  dim: TEXT_DIM,
};

export type HintColor = keyof typeof HINT_COLORS;
