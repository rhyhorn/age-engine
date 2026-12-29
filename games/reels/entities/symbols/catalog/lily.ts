import type { SymbolDefinition } from '../definition.ts';

export const lily: SymbolDefinition = {
  name: 'LILY',
  rarity: 'common',
  payout: 1,
  idle: {
    frames: ['rest', 'left', 'right'],
    sequence: ['rest', 'left', 'left', 'rest', 'right', 'right'],
    frameTicks: 16,
  },
};
