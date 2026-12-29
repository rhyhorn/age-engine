import type { CardDef } from './types.ts';

export const SLASH: CardDef = {
  id: 'slash',
  name: 'SLASH',
  icon: 'sword',
  effects: [{ kind: 'hit', offsets: [1], damage: 2 }],
};

export const DASH: CardDef = {
  id: 'dash',
  name: 'DASH',
  icon: 'dash',
  effects: [{ kind: 'move', cells: 1 }],
};

export const GUARD: CardDef = {
  id: 'guard',
  name: 'GUARD',
  icon: 'guard',
  effects: [{ kind: 'guard', amount: 1 }],
};

export const ARROW: CardDef = {
  id: 'arrow',
  name: 'ARROW',
  icon: 'bow',
  effects: [{ kind: 'shot', damage: 1 }],
};

// Пока отлаживаем атаки — в колоде SLASH и ARROW; DASH и GUARD ждут своей очереди.
export const STARTING_DECK: readonly CardDef[] = [SLASH, ARROW];

/** Колода каждого врага. */
export const ENEMY_DECK: readonly CardDef[] = [SLASH];
