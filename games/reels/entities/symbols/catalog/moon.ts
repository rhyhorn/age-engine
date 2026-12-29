import type { IdleMotion, SymbolDefinition } from '../definition.ts';
import { SLOW_SWAY } from '../motions.ts';

export const moon: SymbolDefinition = {
  name: 'MOON',
  rarity: 'rare',
  payout: 0,
  bonus: { kind: 'perOnField', symbols: ['lily'], amount: 1, topRowAmount: 2 },
  idle: SLOW_SWAY,
};

/** Луна с открытым глазом в верхнем ряду (лист `moon-awake.png`): смотрит, косится по сторонам и моргает. */
export const MOON_AWAKE: IdleMotion = {
  frames: ['half', 'open', 'left', 'right'],
  sequence: [
    'open', 'open', 'open', 'open', 'left', 'left', 'left', 'open',
    'open', 'half', 'open', 'right', 'right', 'right', 'open', 'half',
  ],
  frameTicks: 9,
};
