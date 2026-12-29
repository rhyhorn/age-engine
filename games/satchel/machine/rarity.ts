import { SYMBOL_IDS, type SymbolId } from './symbols.ts';

export type Rarity = 'common' | 'rare';

/** Редкость каждого символа; null — в предметах не бывает: он появляется только на поле. */
export const SYMBOL_RARITY: Readonly<Record<SymbolId, Rarity | null>> = {
  obol: 'common',
  moth: 'common',
  lily: 'common',
  digger: 'common',
  grave: 'common',
  mourner: 'common',
  raven: 'common',
  drowned: 'common',
  oar: 'common',
  whirlpool: 'common',
  candle2: 'common',
  chain: 'common',
  // Начатая свеча в предметах не лежит.
  candle1: null,
  ghost: null,
  moon: 'rare',
  reaper: 'rare',
  scales: 'rare',
  hound: 'rare',
  urn: 'rare',
  scribe: 'rare',
};

export function symbolsOf(rarity: Rarity): SymbolId[] {
  return SYMBOL_IDS.filter((symbol) => SYMBOL_RARITY[symbol] === rarity);
}
