import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const digger: SymbolDefinition = {
  name: 'GRAVEDIGGER',
  rarity: 'common',
  isLiving: true,
  payout: 1,
  bonus: { kind: 'perNeighbour', neighbour: 'obol', amount: 5, consumes: true },
  idle: {
    frames: ['rest', 'lift', 'high'],
    sequence: [...rest(22), 'lift', 'high', 'high', 'lift', 'rest', 'lift', 'high', 'high', 'lift'],
    frameTicks: 6,
  },
};
