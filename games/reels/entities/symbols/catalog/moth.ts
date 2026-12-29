import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const moth: SymbolDefinition = {
  name: 'MOTH',
  rarity: 'common',
  isLiving: true,
  payout: 1,
  bonus: { kind: 'perNeighbour', neighbour: 'lily', amount: 2 },
  idle: {
    frames: ['rest', 'half', 'folded'],
    sequence: [...rest(20), 'half', 'folded', 'half', 'rest', 'half', 'folded', 'half', 'rest', 'half', 'folded', 'half'],
    frameTicks: 4,
  },
};
