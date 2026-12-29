import type { Card } from '../entities/card.ts';

/** Откуда карты попадают в колоду: стартовая колода, награды за победу, повреждения. */

/** Сколько копий каждой карты в стартовой колоде: всего 10 карт. */
const STARTER_COPIES = 5;

/** Стартовая колода. */
export function starterDeck(): Card[] {
  const move: Card = { kind: 'move', range: 2, cost: 1 };
  const fire: Card = { kind: 'fire', damage: 1, cost: 1 };
  const split: Card = { kind: 'split', damage: 1, cost: 1 };
  const slant: Card = { kind: 'slant', cost: 1 };
  const deck: Card[] = [];
  for (let i = 0; i < STARTER_COPIES; i++) deck.push(move, fire);
  // Одна FIRE заменена на SPLIT, одна MOVE — на SLANT (для проверки): колода остаётся в 10 карт.
  deck[deck.lastIndexOf(fire)] = split;
  deck[deck.lastIndexOf(move)] = slant;
  return deck;
}

/** Из каких карт выбирается награда за победу: по одной каждого вида, кроме повреждения. */
export function rewardPool(): Card[] {
  return [
    { kind: 'move', range: 2, cost: 1 },
    { kind: 'slant', cost: 1 },
    { kind: 'fire', damage: 1, cost: 1 },
    { kind: 'split', damage: 1, cost: 1 },
  ];
}

/** Карта повреждения: её кладёт в сброс попадание стрелка. */
export function damageCard(): Card {
  return { kind: 'damage', cost: 1 };
}
