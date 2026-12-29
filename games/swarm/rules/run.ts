import type { Card } from '../entities/card.ts';
import { starterDeck } from './pools.ts';

/**
 * Забег: бои подряд с одной колодой. Победа добавляет в колоду карту-награду, поражение —
 * забег заново. Повреждения в колоду забега не попадают: они только до конца боя.
 */
export interface Run {
  readonly deck: readonly Card[];
}

export function newRun(): Run {
  return { deck: starterDeck() };
}

/** Забег после награды: колода с новой картой. */
export function withCard(run: Run, card: Card): Run {
  return { deck: [...run.deck, card] };
}
