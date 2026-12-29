export type PortraitName = 'toad' | 'boatman' | 'owl' | 'crab' | 'heron' | 'snail';

/**
 * Слот на карте: здоровье врага или способность героя. Один кубик закрывает `exact` ровно с этим значением,
 * `atLeast` — с таким же или больше, `atMost` — с таким же или меньше. `sum` принимает любые кубики и вычитает
 * их значения, а закрывает его тот, которого хватает на весь остаток.
 */
export interface CardSlot {
  readonly kind: 'exact' | 'atLeast' | 'atMost' | 'sum';
  /** У `sum` — до 99: больше не помещается в слот. У остальных — грань кубика, от 1 до 6. */
  readonly value: number;
}

const exact = (value: number): CardSlot => ({ kind: 'exact', value });
const atLeast = (value: number): CardSlot => ({ kind: 'atLeast', value });
const atMost = (value: number): CardSlot => ({ kind: 'atMost', value });
const sum = (value: number): CardSlot => ({ kind: 'sum', value });

/** От одного до трёх слотов. */
export type CardSlots =
  | readonly [CardSlot]
  | readonly [CardSlot, CardSlot]
  | readonly [CardSlot, CardSlot, CardSlot];

export interface Card {
  /** Не длиннее 11 букв: больше не помещается на карту. */
  readonly name: string;
  readonly portrait: PortraitName;
}

/** Способность: заряжена, когда закрыты все слоты; после применения их надо заполнить снова. */
export interface Ability {
  readonly slots: CardSlots;
  /** Сколько кубиков она добавляет на поднос. */
  readonly extraDice: number;
}

/** Герой или помощник. */
export interface AllyCard extends Card {
  readonly health: number;
  /** null — способности пока нет. */
  readonly ability: Ability | null;
}

export interface EnemyCard extends Card {
  readonly attack: number;
  readonly health: CardSlots;
}

export const TOAD: EnemyCard = { name: 'TOAD', portrait: 'toad', attack: 2, health: [exact(2), exact(3), sum(9)] };
export const CRAB: EnemyCard = { name: 'CRAB', portrait: 'crab', attack: 3, health: [exact(1), exact(4), exact(5)] };
export const HERON: EnemyCard = { name: 'HERON', portrait: 'heron', attack: 3, health: [atLeast(4), atLeast(5)] };
export const SNAIL: EnemyCard = { name: 'SNAIL', portrait: 'snail', attack: 2, health: [atMost(3), atMost(2)] };
export const BOATMAN: AllyCard = {
  name: 'BOATMAN',
  portrait: 'boatman',
  health: 20,
  ability: { slots: [sum(3), sum(3)], extraDice: 2 },
};
export const OWL: AllyCard = { name: 'OWL', portrait: 'owl', health: 10, ability: null };
