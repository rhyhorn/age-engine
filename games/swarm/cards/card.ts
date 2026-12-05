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
    /** Пуля летит вверх по столбцу корабля и бьёт первого врага на пути. */
    | { readonly kind: 'fire'; readonly damage: number }
  );

export type CardKind = Card['kind'];

export const CARD_NAMES: Record<CardKind, string> = {
  move: 'MOVE',
  fire: 'FIRE',
};

/** Число на карте: дальность хода или урон. */
export function cardValue(card: Card): number {
  return card.kind === 'move' ? card.range : card.damage;
}

/** Порядок карт в списке: по виду, как в `CARD_NAMES`, затем по числу. */
export function compareCards(a: Card, b: Card): number {
  const kinds = Object.keys(CARD_NAMES);
  return kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || cardValue(a) - cardValue(b);
}

/** Сколько копий каждой карты в стартовой колоде: всего 10 карт. */
const STARTER_COPIES = 5;

/** Стартовая колода. */
export function starterDeck(): Card[] {
  const move: Card = { kind: 'move', range: 2, cost: 1 };
  const fire: Card = { kind: 'fire', damage: 1, cost: 1 };
  const deck: Card[] = [];
  for (let i = 0; i < STARTER_COPIES; i++) deck.push(move, fire);
  return deck;
}

/** Подробное описание карты для блока описания. */
export function cardDescription(card: Card): string {
  return `COSTS ${card.cost} ACTION. ${cardEffect(card)}`;
}

function cardEffect(card: Card): string {
  switch (card.kind) {
    case 'move':
      return `MOVE THE SHIP UP TO ${card.range} CELLS. NO DIAGONALS. CELLS WITH ENEMIES ARE BLOCKED.`;
    case 'fire':
      return `SHOOT STRAIGHT UP. THE FIRST ENEMY IN THE COLUMN TAKES ${card.damage} DAMAGE.`;
  }
}
