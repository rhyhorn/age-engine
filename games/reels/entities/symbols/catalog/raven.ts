import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const raven: SymbolDefinition = {
  name: 'RAVEN',
  rarity: 'common',
  isLiving: true,
  payout: 0,
  bonus: { kind: 'withoutLiving', amount: 7 },
  idle: {
    frames: ['rest', 'bow', 'caw'],
    sequence: [...rest(16), 'bow', 'bow', 'rest', 'rest', 'caw', 'caw', 'rest', 'caw', 'caw'],
    frameTicks: 7,
  },
};
