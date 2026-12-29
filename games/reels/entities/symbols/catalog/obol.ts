import type { SymbolDefinition } from '../definition.ts';
import { rest } from '../motions.ts';

export const obol: SymbolDefinition = {
  name: 'OBOL',
  rarity: 'common',
  payout: 1,
  idle: {
    frames: ['rest', 'glint1', 'glint2', 'glint3', 'glint4', 'glint5'],
    sequence: [...rest(30), 'glint1', 'glint2', 'glint3', 'glint4', 'glint5'],
    frameTicks: 5,
  },
};
