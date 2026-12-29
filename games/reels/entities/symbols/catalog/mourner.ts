import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const mourner: SymbolDefinition = {
  name: 'MOURNER',
  rarity: 'common',
  isLiving: true,
  payout: 3,
  places: { symbol: 'obol', replaces: 'lily' },
  idle: {
    frames: ['rest', 'tear1', 'tear2', 'tear3'],
    sequence: [...rest(12), 'tear1', 'tear1', 'tear2', 'tear3'],
    frameTicks: 7,
  },
};
