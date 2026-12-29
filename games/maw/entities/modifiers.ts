/**
 * Модификаторы шансов из книги в левом нижнем углу. Каждый — процент от `MIN_MODIFIER` до
 * `MAX_MODIFIER`: клетки с этим содержимым становятся вероятнее (больше 0) или реже (меньше 0).
 */
export type Modifier = 'attackChance' | 'magicChance' | 'appleChance' | 'chestChance' | 'spikesChance';

export type Modifiers = Record<Modifier, number>;

/** При -100% на такие клетки не попасть, пока в ряду есть другие. */
export const MIN_MODIFIER = -100;
export const MAX_MODIFIER = 100;

export const NO_MODIFIERS: Modifiers = {
  attackChance: 0,
  magicChance: 0,
  appleChance: 0,
  chestChance: 0,
  spikesChance: 0,
};

export function clampModifier(value: number): number {
  return Math.min(MAX_MODIFIER, Math.max(MIN_MODIFIER, value));
}

/** Процент со знаком, как в книге: +50, -50, +0. Знака `%` нет — в книге он не помещается. */
export function formatModifier(value: number): string {
  return `${value < 0 ? '' : '+'}${value}`;
}
