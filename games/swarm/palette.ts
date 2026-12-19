import { rgb } from 'age';

export const BACKGROUND = rgb(8, 9, 18);

export const FIELD_EDGE = rgb(52, 62, 110);
export const CELL_FILL = rgb(16, 19, 36);
/** Нижние ряды — зона, где враги уже опасны. */
export const DANGER_FILL = rgb(36, 16, 26);
export const DANGER_EDGE = rgb(120, 40, 56);
/** Клетки, куда можно пойти картой движения. */
export const REACH_FILL = rgb(30, 70, 96);
export const REACH_CURSOR = rgb(120, 220, 255);
/** Линия выстрела. */
export const FIRE_FILL = rgb(90, 60, 24);
export const FIRE_CURSOR = rgb(255, 170, 60);
/** Курсор осмотра поля. */
export const INSPECT_CURSOR = rgb(230, 236, 255);

export const BULLET = rgb(255, 240, 170);
/** Выстрел стрелка и, при осмотре стрелка, его линия огня. */
export const ENEMY_BULLET = rgb(235, 140, 255);
export const THREAT_FILL = rgb(58, 24, 74);
export const THREAT_CURSOR = rgb(235, 140, 255);

export const HAND_FILL = rgb(14, 15, 28);
export const HAND_EDGE = rgb(52, 62, 110);
export const TEXT_DIM = rgb(110, 118, 160);
export const TEXT_LIGHT = rgb(220, 226, 245);

export const CARD_FILL = rgb(28, 34, 62);
export const CARD_EDGE = rgb(90, 104, 170);
export const CARD_SELECTED = rgb(255, 210, 90);
/** Карты в руке, когда розыгрыши на этот ход кончились. */
export const CARD_DISABLED_EDGE = rgb(52, 58, 90);
export const CARD_DISABLED_TEXT = rgb(90, 96, 130);


/** Числа карты — на самой карте и в её описании: дальность, урон. */
export const CARD_VALUE = rgb(255, 210, 90);

/** Стопки: колода рубашкой вверх, сброс лицом вверх, пустая — контур. */
export const PILE_BACK_FILL = rgb(36, 46, 96);
export const PILE_BACK_EDGE = rgb(110, 126, 200);
export const PILE_BACK_INNER = rgb(58, 70, 132);
export const PILE_FACE_FILL = rgb(170, 176, 204);
export const PILE_FACE_EDGE = rgb(70, 76, 110);
export const PILE_FACE_TEXT = rgb(24, 26, 44);
export const PILE_EMPTY = rgb(52, 62, 110);

/** Страх: полоса и значок на враге в опасной зоне — сколько страха он добавит. */
export const FEAR_FILL = rgb(230, 70, 80);
export const FEAR_BADGE = rgb(120, 20, 36);
export const FEAR_BADGE_EDGE = rgb(255, 120, 120);
export const FEAR_BADGE_TEXT = rgb(255, 236, 236);

/** Панель поражения. */
export const DEFEAT_FILL = rgb(30, 10, 18);
export const DEFEAT_EDGE = rgb(160, 40, 56);
export const DEFEAT_TITLE = rgb(255, 90, 100);

/** Панель победы. */
export const VICTORY_FILL = rgb(12, 26, 34);
export const VICTORY_EDGE = rgb(90, 190, 220);
export const VICTORY_TITLE = rgb(255, 210, 90);

/** Иконка кнопки Y и полоса удержания для конца хода. */
export const BUTTON_ICON = rgb(70, 80, 130);
export const BUTTON_ICON_HELD = rgb(255, 210, 90);
export const BUTTON_LETTER = rgb(230, 234, 250);
export const BUTTON_LETTER_HELD = rgb(40, 30, 10);
export const HOLD_BAR_EDGE = rgb(52, 62, 110);
export const HOLD_BAR_FILL = rgb(255, 210, 90);

/** Полоса прокрутки в окне стопки. */
export const SCROLL_TRACK = rgb(52, 62, 110);
export const SCROLL_THUMB = rgb(140, 154, 220);
