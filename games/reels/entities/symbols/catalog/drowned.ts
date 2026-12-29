import type { SymbolDefinition } from '../definition.ts';

export const drowned: SymbolDefinition = {
  name: 'DROWNED',
  rarity: 'common',
  payout: 0,
  bonus: { kind: 'bottomRow', amount: 6 },
  sinksBeside: 'whirlpool',
  idle: {
    frames: ['rest', 'lower', 'lowest'],
    sequence: ['rest', 'rest', 'lower', 'lowest', 'lowest', 'lower'],
    frameTicks: 18,
  },
};
