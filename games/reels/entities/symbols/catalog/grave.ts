import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const grave: SymbolDefinition = {
  name: 'GRAVE',
  rarity: 'common',
  payout: 1,
  buried: { coins: 10, symbol: 'ghost' },
  idle: {
    frames: ['rest', 'wisp1', 'wisp2', 'wisp3'],
    sequence: [...rest(18), 'wisp1', 'wisp1', 'wisp2', 'wisp2', 'wisp3', 'wisp3'],
    frameTicks: 6,
  },
};
