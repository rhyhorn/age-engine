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

export const STARTING_DECK: readonly CardDef[] = [SLASH, DASH, GUARD, ARROW];
