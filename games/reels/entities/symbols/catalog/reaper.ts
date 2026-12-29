import type { SymbolDefinition } from '../definition.ts';
import { SLOW_SWAY } from '../motions.ts';

export const reaper: SymbolDefinition = {
  name: 'REAPER',
  rarity: 'rare',
  payout: 0,
  bonus: { kind: 'perOnField', symbols: ['drowned', 'ghost'], amount: 1 },
  converts: { into: 'ghost', amount: 15, limit: 1 },
  idle: SLOW_SWAY,
};
