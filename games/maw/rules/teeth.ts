import type { Random } from 'age';
import { clampModifier, NO_MODIFIERS, type Modifier, type Modifiers } from '../entities/modifiers.ts';
import { pickCells } from './random.ts';

/** Свойство зуба: пока он во рту, прибавляет `value` процентов к модификатору. */
export interface ToothModifierProperty {
  readonly modifier: Modifier;
  readonly value: number;
}

/** Свойство зуба: пока он во рту, прибавляет `goldMultiplier` к множителю золота. */
export interface ToothGoldProperty {
  readonly goldMultiplier: number;
}

export type ToothProperty = ToothModifierProperty | ToothGoldProperty;

export interface Tooth {
  /** Название в комнате зубов — не длиннее 7 символов, шире карточка не вмещает. */
  readonly name: string;
  /** У зуба одно или два свойства. */
  readonly properties: readonly [ToothProperty] | readonly [ToothProperty, ToothProperty];
}

/** Слот рта: зуб или null, если он пуст. */
export type ToothSlot = Tooth | null;

/** Слотов во рту: две челюсти по шесть. Верхняя — первые шесть. */
export const TOOTH_SLOT_COUNT = 12;
/** Сколько разных зубов предлагает комната зубов. */
export const TOOTH_OFFER_COUNT = 4;

export function isModifierProperty(property: ToothProperty): property is ToothModifierProperty {
  return 'modifier' in property;
}

/** Хорошо ли для героя, когда модификатор растёт: больше яблок — да, больше врагов — нет. */
const HELPS_WHEN_RAISED: Record<Modifier, boolean> = {
  attackChance: false,
  magicChance: false,
  appleChance: true,
  chestChance: true,
  spikesChance: false,
};

/** Свойство помогает герою (усиление), а не мешает (ослабление). */
export function isHelpful(property: ToothProperty): boolean {
  if (isModifierProperty(property)) return property.value > 0 === HELPS_WHEN_RAISED[property.modifier];
  return property.goldMultiplier > 0;
}

/** Пробный зуб из прототипа: физические враги чаще, яблоки реже. */
const BLOODY: Tooth = {
  name: 'BLOODY',
  properties: [
    { modifier: 'attackChance', value: 50 },
    { modifier: 'appleChance', value: -50 },
  ],
};
const SWEET: Tooth = { name: 'SWEET', properties: [{ modifier: 'appleChance', value: 25 }] };
const GREEDY: Tooth = { name: 'GREEDY', properties: [{ goldMultiplier: 1 }] };

/**
 * Все зубы, которые могут предложить за забег, — числа из прототипа. Взятый зуб из пула не
 * пропадает, так что во рту может оказаться два одинаковых.
 */
export const TOOTH_POOL: readonly Tooth[] = [
  BLOODY,
  SWEET,
  {
    name: 'FANG',
    properties: [
      { modifier: 'attackChance', value: 25 },
      { modifier: 'magicChance', value: -25 },
    ],
  },
  {
    name: 'GOLDEN',
    properties: [
      { modifier: 'chestChance', value: 50 },
      { modifier: 'appleChance', value: -25 },
    ],
  },
  { name: 'MOON', properties: [{ modifier: 'magicChance', value: -50 }] },
  {
    name: 'ROTTEN',
    properties: [
      { modifier: 'appleChance', value: 42 },
      { modifier: 'magicChance', value: 25 },
    ],
  },
  {
    name: 'IRON',
    properties: [
      { modifier: 'attackChance', value: -30 },
      { modifier: 'chestChance', value: -20 },
    ],
  },
  { name: 'BONE', properties: [{ modifier: 'chestChance', value: 25 }] },
  {
    name: 'CRYSTAL',
    properties: [
      { modifier: 'magicChance', value: 40 },
      { modifier: 'chestChance', value: 40 },
    ],
  },
  {
    name: 'WISDOM',
    properties: [
      { modifier: 'appleChance', value: 30 },
      { modifier: 'attackChance', value: 20 },
    ],
  },
  GREEDY,
];

/** Зубы, с которыми начинается забег. Жадный — чтобы сразу был виден множитель золота. */
export const STARTING_TEETH: readonly Tooth[] = [BLOODY, SWEET, GREEDY];

const ALL_SLOTS = Array.from({ length: TOOTH_SLOT_COUNT }, (_, slot) => slot);

/** Рот в начале забега: каждый стартовый зуб в своём случайном слоте, остальные пусты. */
export function createStartingMouth(random: Random): ToothSlot[] {
  const mouth: ToothSlot[] = Array.from({ length: TOOTH_SLOT_COUNT }, () => null);
  pickCells(ALL_SLOTS, STARTING_TEETH.length, random).forEach((slot, index) => {
    mouth[slot] = STARTING_TEETH[index]!;
  });
  return mouth;
}

/**
 * Положить зуб в случайный пустой слот, а если рот полон — на место случайного зуба.
 * Возвращает слот и что в нём было.
 */
export function addTooth(mouth: ToothSlot[], tooth: Tooth, random: Random): { slot: number; previous: ToothSlot } {
  const empty = ALL_SLOTS.filter((slot) => mouth[slot] === null);
  const slot = random.pick(empty.length > 0 ? empty : ALL_SLOTS);
  const previous = mouth[slot] ?? null;
  mouth[slot] = tooth;
  return { slot, previous };
}

/** `TOOTH_OFFER_COUNT` разных случайных зубов из пула. */
export function createToothOffers(random: Random): Tooth[] {
  const indices = TOOTH_POOL.map((_, index) => index);
  return pickCells(indices, TOOTH_OFFER_COUNT, random).map((index) => TOOTH_POOL[index]!);
}

/**
 * Модификаторы — свойства всех зубов во рту, сложенные и ограниченные `MIN_MODIFIER`..
 * `MAX_MODIFIER`. Других источников нет, поэтому модификаторы не хранятся, а считаются.
 */
export function getTeethModifiers(mouth: readonly ToothSlot[]): Modifiers {
  const total = { ...NO_MODIFIERS };
  for (const tooth of mouth) {
    for (const property of tooth?.properties ?? []) {
      if (isModifierProperty(property)) total[property.modifier] += property.value;
    }
  }
  for (const modifier of Object.keys(total) as Modifier[]) {
    total[modifier] = clampModifier(total[modifier]);
  }
  return total;
}

/** Сколько зубы во рту прибавляют к множителю золота героя. */
export function getTeethGoldMultiplier(mouth: readonly ToothSlot[]): number {
  let total = 0;
  for (const tooth of mouth) {
    for (const property of tooth?.properties ?? []) {
      if (!isModifierProperty(property)) total += property.goldMultiplier;
    }
  }
  return total;
}
