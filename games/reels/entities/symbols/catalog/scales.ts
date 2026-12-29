import type { SymbolDefinition } from '../definition.ts';
import { SLOW_SWAY } from '../motions.ts';

export const scales: SymbolDefinition = {
  name: 'SCALES',
  rarity: 'rare',
  payout: 0,
  bonus: { kind: 'perOnField', symbols: ['obol'], amount: 3 },
  idle: SLOW_SWAY,
};
