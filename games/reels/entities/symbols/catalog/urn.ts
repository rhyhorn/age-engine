import type { SymbolDefinition } from '../definition.ts';

export const urn: SymbolDefinition = {
  name: 'URN',
  rarity: 'rare',
  payout: 0,
  bonus: { kind: 'perRemoved', amount: 4 },
  idle: {
    frames: ['rest', 'ash1', 'ash2', 'ash3'],
    sequence: ['rest', 'rest', 'ash1', 'ash2', 'ash3'],
    frameTicks: 10,
  },
};
