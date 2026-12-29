import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const scribe: SymbolDefinition = {
  name: 'SCRIBE',
  rarity: 'rare',
  isLiving: true,
  payout: 0,
  bonus: { kind: 'perArrived', amount: 3 },
  idle: {
    frames: ['rest', 'left', 'right'],
    sequence: [...rest(8), 'left', 'right', 'left', 'right', 'left', 'right'],
    frameTicks: 7,
  },
};
