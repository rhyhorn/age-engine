/**
 * Виды карт: параметры (`Card`), название, число на карте и описание. Новая карта: вид в `Card`,
 * строки в `CARD_NAMES`, `cardValue`, `cardEffect`; что она делает — `playCard` в
 * scenes/battle/BattleScene.ts; картинка — `ART` в art/generate.mjs и `CARD_ART_ORDER` в resources.ts;
 * в награды и стартовую колоду — `pools.ts`.
 */

/** Сколько очков действия тратит розыгрыш карты (`Battle.actionsLeft`): от 1 до `MAX_COST`. */
/** На карте стоимость — ряд молний, больше 5 в ширину карты не помещается. */
export const MAX_COST = 5;

interface CardCost {
  readonly cost: number;
}

export type Card = CardCost &
  (
    /** Корабль переходит в клетку на расстоянии до `range` шагов. */
    | { readonly kind: 'move'; readonly range: number }
    /** Как `move`, но только по диагонали, на любое число клеток — до края поля. */
    | { readonly kind: 'slant' }
    /** Пуля летит вверх по столбцу корабля и бьёт первого врага на пути. */
    | { readonly kind: 'fire'; readonly damage: number }
    /** Как `fire`, но попав во врага, пуля делится на две — влево и вправо по его ряду. */
    | { readonly kind: 'split'; readonly damage: number }
    /** Повреждение от выстрела стрелка: ничего не делает, разыгранная — уходит из колоды насовсем. */
    | { readonly kind: 'damage' }
  );

export type CardKind = Card['kind'];

export const CARD_NAMES: Record<CardKind, string> = {
  move: 'MOVE',
  slant: 'SLANT',
  fire: 'FIRE',
  split: 'SPLIT',
  damage: 'DAMAGE',
};

/** Число на карте: дальность хода или урон; `null` — числа нет (SLANT ходит до края поля, DAMAGE ничего не делает). */
export function cardValue(card: Card): number | null {
  switch (card.kind) {
    case 'move':
      return card.range;
    case 'slant':
    case 'damage':
      return null;
    case 'fire':
    case 'split':
      return card.damage;
  }
}

/** Карты-выстрелы: пуля вверх по столбцу корабля. */
export type ShotCard = Extract<Card, { kind: 'fire' | 'split' }>;

/** Порядок карт в списке: по виду, как в `CARD_NAMES`, затем по числу. */
export function compareCards(a: Card, b: Card): number {
  const kinds = Object.keys(CARD_NAMES);
  return kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || (cardValue(a) ?? 0) - (cardValue(b) ?? 0);
}

/** Разыгранная карта не идёт в сброс, а уходит из колоды до конца боя. */
export function leavesOnPlay(card: Card): boolean {
  return card.kind === 'damage';
}

/** Подробное описание карты для блока описания. */
export function cardDescription(card: Card): string {
  return `COSTS ${card.cost} ACTION. ${cardEffect(card)}`;
}

function cardEffect(card: Card): string {
  switch (card.kind) {
    case 'move':
      return `MOVE THE SHIP UP TO ${card.range} CELLS. NO DIAGONALS. ENEMIES BLOCK THE WAY.`;
    case 'slant':
      return 'MOVE THE SHIP ANY NUMBER OF CELLS DIAGONALLY, UP TO THE EDGE OF THE FIELD. ENEMIES BLOCK THE WAY.';
    case 'fire':
      return `SHOOT STRAIGHT UP. THE FIRST ENEMY IN THE COLUMN TAKES ${card.damage} DAMAGE.`;
    case 'split':
      return `SHOOT UP. THE FIRST ENEMY HIT TAKES ${card.damage} DAMAGE AND THE SHOT SPLITS: 2 BULLETS FLY LEFT AND RIGHT FOR ${card.damage} DAMAGE EACH.`;
    case 'damage':
      return 'DOES NOTHING. PLAYED, IT LEAVES THE DECK FOR GOOD. NOT PLAYED, IT STAYS IN THE DECK.';
  }
}
