import { SCREEN_HEIGHT, SCREEN_WIDTH, type Point, type Rect } from 'age';
import { STASH_PLACES, TRAY_PLACES, type AllyId, type Battle, type Place, type Target } from '../../rules/Battle.ts';
import { DIE_SIDES } from '../../entities/dice.ts';

const CARD_WIDTH = 50;
const ENEMY_STEP = 52;
const ENEMY_ROW: Point = { x: 2, y: 38 };

/** Место врага на доске: ряд от левого края к колоде. */
export function enemyPosition(index: number): Point {
  return { x: ENEMY_ROW.x + index * ENEMY_STEP, y: ENEMY_ROW.y };
}

/** Колода в правом верхнем углу: выше ряда врагов, чтобы под ней поместились монета и набор. */
export const DECK: Point = { x: 262, y: 4 };

export const ALLY_POSITIONS: Readonly<Record<AllyId, Point>> = {
  hero: { x: 4, y: 124 },
  helper: { x: 56, y: 124 },
};

/** Куда долетает карта врага при ударе: верхний край карты цели. */
export function attackPoint(victim: AllyId): Point {
  const { x, y } = ALLY_POSITIONS[victim];
  return { x, y: y - 48 };
}

export const WAVE_TEXT: Point = { x: 100, y: 16 };
export const DEFEAT_PANEL: Rect = { x: 90, y: 84, width: 140, height: 64 };

const SLOT_SIZE = 18;
/** Шаг слотов; промежуток оставлен под рамку курсора. */
const SLOT_STEP = 21;
const PANEL_PADDING = 3;

/** Размер панели со слотами в `columns` столбцов и `rows` рядов. */
function slotsSize(columns: number, rows: number): { width: number; height: number } {
  const size = (count: number): number => (count - 1) * SLOT_STEP + SLOT_SIZE + PANEL_PADDING * 2;
  return { width: size(columns), height: size(rows) };
}

// Шире подносу не дают карта помощника и панель набора.
const MAX_TRAY_COLUMNS = 8;
/** До восьми кубиков лежат в один ряд, больше — в два поровну. */
const TRAY_COLUMNS = TRAY_PLACES.length <= MAX_TRAY_COLUMNS ? TRAY_PLACES.length : Math.ceil(TRAY_PLACES.length / 2);
const TRAY_SIZE = slotsSize(TRAY_COLUMNS, Math.ceil(TRAY_PLACES.length / TRAY_COLUMNS));
/** Середина места между картой помощника и панелью набора. */
const TRAY_CENTER: Point = { x: 199, y: 161 };
/** Поднос облегает свои слоты. */
export const TRAY: Rect = {
  x: Math.floor(TRAY_CENTER.x - TRAY_SIZE.width / 2),
  y: Math.floor(TRAY_CENTER.y - TRAY_SIZE.height / 2),
  ...TRAY_SIZE,
};
/** Запас — под картами героя и помощника. */
export const STASH: Rect = { x: 22, y: 205, ...slotsSize(STASH_PLACES.length, 1) };
/** Чем закончить ход: у нижнего края подпись и под ней шкала удержания. */
export const TURN_LABEL_Y = 213;
/** Подсказка о выбранной способности — строкой выше. */
export const ABILITY_LABEL_Y = 199;
export const TURN_GAUGE: Rect = { x: 154, y: 225, width: 90, height: 8 };

/** Слот места на подносе или в запасе. */
export function placeRect(place: Place): Rect {
  const stashIndex = STASH_PLACES.indexOf(place);
  return stashIndex === -1
    ? slotRect(TRAY, place % TRAY_COLUMNS, Math.floor(place / TRAY_COLUMNS))
    : slotRect(STASH, stashIndex, 0);
}

function slotRect(panel: Rect, column: number, row: number): Rect {
  return {
    x: panel.x + PANEL_PADDING + column * SLOT_STEP,
    y: panel.y + PANEL_PADDING + row * SLOT_STEP,
    width: SLOT_SIZE,
    height: SLOT_SIZE,
  };
}

/** Центр кубика, лежащего на своём месте. */
export function placeCenter(place: Place): Point {
  return center(placeRect(place));
}

/** Панель набора: слоты от 1 до 6 сверху вниз, над ней — монета-награда. */
const SET_SIZE = slotsSize(1, DIE_SIDES);
const SET_MARGIN = 6;
/** Прижата к правому нижнему углу. */
export const SET_PANEL: Rect = {
  x: SCREEN_WIDTH - SET_MARGIN - SET_SIZE.width,
  y: SCREEN_HEIGHT - SET_MARGIN - SET_SIZE.height,
  ...SET_SIZE,
};
export const SET_COIN: Point = { x: SET_PANEL.x + SET_PANEL.width / 2, y: SET_PANEL.y - 11 };

export function setSlotRect(value: number): Rect {
  return slotRect(SET_PANEL, 0, value - 1);
}

export function setSlotCenter(value: number): Point {
  return center(setSlotRect(value));
}

/** Центр монеты в кошельке игрока, число — справа от неё. */
export const PURSE: Point = { x: 16, y: 16 };

const BADGE_SIZE = 16;
const BADGE_MARGIN = 2;
const BADGE_Y = 10;

/**
 * Плашка под именем, в левом или правом углу карты, лежащей в `card`. У врага справа атака, у героя
 * и помощника слева здоровье, справа способность. Размером со слот, на атаку и здоровье кладут кубики.
 */
export function badgeRect(card: Point, side: 'left' | 'right'): Rect {
  const x = side === 'left' ? BADGE_MARGIN : CARD_WIDTH - BADGE_SIZE - BADGE_MARGIN;
  return { x: card.x + x, y: card.y + BADGE_Y, width: BADGE_SIZE, height: BADGE_SIZE };
}

// Слот ровно в кубик: так три слота помещаются на карту с промежутком, в который отходят уголки
// подсвеченного слота.
const CARD_SLOT_SIZE = 14;
const CARD_SLOT_STEP = 16;
const CARD_SLOT_Y = 56;

/** Слот под портретом на карте, лежащей в `card`; ряд из `count` слотов — по центру карты. */
export function cardSlotRect(card: Point, index: number, count: number): Rect {
  const rowWidth = CARD_SLOT_SIZE + (count - 1) * CARD_SLOT_STEP;
  const left = Math.floor((CARD_WIDTH - rowWidth) / 2);
  return {
    x: card.x + left + index * CARD_SLOT_STEP,
    y: card.y + CARD_SLOT_Y,
    width: CARD_SLOT_SIZE,
    height: CARD_SLOT_SIZE,
  };
}

/** Центр места, куда кладут кубик со значением `value`. */
export function targetCenter(target: Target, value: number, battle: Battle): Point {
  switch (target.kind) {
    case 'heal':
      return center(badgeRect(ALLY_POSITIONS[target.ally], 'left'));
    case 'weaken':
      return center(badgeRect(enemyPosition(target.enemy), 'right'));
    case 'enemy':
      return center(cardSlotRect(enemyPosition(target.enemy), target.slot, battle.enemyAt(target.enemy).health.count));
    case 'ability':
      return center(cardSlotRect(ALLY_POSITIONS[target.ally], target.slot, battle.abilities[target.ally]!.count));
    case 'set':
      return setSlotCenter(value);
    case 'stash':
      return placeCenter(target.place);
  }
}

export function center({ x, y, width, height }: Rect): Point {
  return { x: x + width / 2, y: y + height / 2 };
}

/** Откуда вылетают кубики: из-за карты помощника. */
export const THROW_FROM: Point = { x: 92, y: 168 };
