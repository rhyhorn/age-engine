import type { Battle } from '../battle/Battle.ts';
import type { Fighter } from '../battle/fighter.ts';
import type { Deck } from '../cards/deck.ts';
import { targetCells } from '../cards/effects.ts';

/** Что враг помнит между ходами. */
export interface EnemyState {
  readonly deck: Deck;
  /**
   * Враг прицелился: вышел на позицию и ударит в свой следующий ход, а
   * герой за свой ход может уйти.
   */
  aiming: boolean;
}

/**
 * Что враг делает в свой ход: attack — разыграть стек,
 * aim — прицелиться (удар — в следующий ход), prepare — положить карту из
 * руки в стек, approach — шаг к герою.
 */
export type EnemyAction =
  | { readonly kind: 'attack' }
  | { readonly kind: 'aim' }
  | { readonly kind: 'prepare'; readonly handIndex: number }
  | { readonly kind: 'approach' };

/**
 * Ход врага. Прицелился в прошлый ход — бьёт, даже если герой ушёл. Иначе:
 * подготовленная атака достаёт героя — целится; есть карты в руке — готовит
 * атаку; иначе идёт к герою, чтобы выйти на ударную позицию.
 */
export function chooseEnemyAction(battle: Battle, enemy: Fighter, state: EnemyState): EnemyAction {
  if (state.aiming) return { kind: 'attack' };
  if (stackReachesHero(battle, enemy, state.deck)) return { kind: 'aim' };
  if (state.deck.hand.length > 0 && !state.deck.isStackFull) return { kind: 'prepare', handIndex: 0 };
  return { kind: 'approach' };
}

// Считается по текущей позиции: сдвиги карт стека в середине атаки не учитываются.
function stackReachesHero(battle: Battle, enemy: Fighter, deck: Deck): boolean {
  const { hero, lane } = battle;
  return deck.stack.some((card) =>
    card.def.effects.some((effect) => targetCells(lane, enemy, effect).includes(hero.cell)),
  );
}
