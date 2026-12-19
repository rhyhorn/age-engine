import type { Random } from 'age';

/** Сколько кубиков игрок бросает в начале хода. */
export const START_DICE = 2;
export const DIE_SIDES = 6;

/**
 * Красным можно лечиться, оранжевым — ослабить атаку врага; в остальном
 * цветные кубики как обычные.
 */
export type DieColor = 'white' | 'red' | 'orange';

/** Сколько кубиков каждого цвета приходится в среднем на шесть. */
const COLOR_ODDS: readonly DieColor[] = ['white', 'white', 'white', 'white', 'red', 'orange'];

export interface Die {
  /** От 1 до `DIE_SIDES`. */
  readonly value: number;
  readonly color: DieColor;
}

export function rollDice(random: Random, count: number): Die[] {
  return Array.from({ length: count }, () => ({
    value: random.int(1, DIE_SIDES),
    color: random.pick(COLOR_ODDS),
  }));
}
