import type { SymbolDefinition } from '../definition.ts';

export const ghost: SymbolDefinition = {
  name: 'GHOST',
  rarity: null,
  payout: 0,
  bonus: { kind: 'topRow', amount: 20 },
  leaves: true,
  idle: {
    frames: ['rest', 'wave1', 'wave2', 'wave3'],
    sequence: ['rest', 'wave1', 'wave2', 'wave3'],
    frameTicks: 12,
  },
};
