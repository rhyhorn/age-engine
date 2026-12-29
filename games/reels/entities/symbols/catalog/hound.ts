import type { SymbolDefinition } from '../definition.ts';
import { SLOW_SWAY } from '../motions.ts';

export const hound: SymbolDefinition = {
  name: 'HOUND',
  rarity: 'rare',
  payout: 0,
  bonus: { kind: 'perNeighbour', neighbour: 'any', amount: 2 },
  idle: SLOW_SWAY,
};
