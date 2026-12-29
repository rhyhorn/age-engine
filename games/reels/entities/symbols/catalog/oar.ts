import type { SymbolDefinition } from '../definition.ts';
import { SLOW_SWAY } from '../motions.ts';

export const oar: SymbolDefinition = {
  name: 'OAR',
  rarity: 'common',
  payout: 0,
  bonus: { kind: 'bottomRowShifts', amount: 1 },
  idle: SLOW_SWAY,
};
