import type { IdleMotion, Rarity, SymbolDefinition, SymbolId } from '../definition.ts';

/** Дрожит огонь; свечи разной длины — в одном ритме. */
const CANDLE_MOTION: IdleMotion = {
  frames: ['rest', 'left', 'right'],
  sequence: ['rest', 'left', 'rest', 'right', 'right', 'rest', 'left', 'right'],
  frameTicks: 7,
};

// Свеча каждой длины — свой вид: так остаток виден на поле и сохраняется вместе с инвентарём.
// Начатых свечей в выборе не бывает.
export const candle = burning(5, 'candle4', 'common');
export const candle4 = burning(4, 'candle3', null);
export const candle3 = burning(3, 'candle2', null);
export const candle2 = burning(2, 'candle1', null);
export const candle1 = burning(1, null, null);

function burning(spinsLeft: number, next: SymbolId | null, rarity: Rarity | null): SymbolDefinition {
  return {
    name: 'CANDLE',
    rarity,
    payout: 0,
    bonus: { kind: 'perNeighbour', neighbour: 'any', amount: 2 },
    burning: { spinsLeft, next },
    burnsNeighbour: { symbol: 'moth', amount: 4 },
    idle: CANDLE_MOTION,
  };
}
