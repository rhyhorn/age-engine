import type { SymbolDefinition } from '../definition.ts';

export const whirlpool: SymbolDefinition = {
  name: 'WHIRLPOOL',
  rarity: 'common',
  payout: 0,
  bonus: { kind: 'perShiftedReel', amount: 2 },
  converts: { into: 'drowned', amount: 0, onlyInWater: true },
  idle: {
    frames: ['turn1', 'turn2', 'turn3'],
    sequence: ['turn1', 'turn2', 'turn3'],
    frameTicks: 9,
  },
};
