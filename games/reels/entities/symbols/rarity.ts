import type { Random } from 'age';
import { RARITIES, SYMBOL_IDS, type Rarity, type SymbolId } from './definition.ts';
import { SYMBOLS } from './symbols.ts';

/** За что предложен выбор: за пуск или в награду «редкий символ» за точку карты. */
export type OfferKind = 'spin' | 'reward';

/** С каким весом в каждое место выбора попадает символ такой редкости. Внутри редкости все символы равны. */
export const OFFER_WEIGHTS: Readonly<Record<OfferKind, Readonly<Record<Rarity, number>>>> = {
  spin: { common: 95, rare: 5 },
  reward: { common: 0, rare: 100 },
};

const OFFER_SIZE = 3;

export function symbolsOf(rarity: Rarity): SymbolId[] {
  return SYMBOL_IDS.filter((symbol) => SYMBOLS[symbol].rarity === rarity);
}

/** Символы на выбор, все разные: для каждого места сначала решается редкость, потом символ. `excluded` не предлагаются. */
export function rollOffer(random: Random, kind: OfferKind, excluded: readonly SymbolId[] = []): SymbolId[] {
  const weights = OFFER_WEIGHTS[kind];
  const pools = RARITIES.map((rarity) => ({
    weight: weights[rarity],
    symbols: symbolsOf(rarity).filter((symbol) => !excluded.includes(symbol)),
  }));
  const offer: SymbolId[] = [];
  while (offer.length < OFFER_SIZE) {
    const available = pools.filter(({ weight, symbols }) => weight > 0 && symbols.length > 0);
    if (available.length === 0) break;
    const { symbols } = random.pickWeighted(available, ({ weight }) => weight);
    offer.push(...symbols.splice(random.int(0, symbols.length - 1), 1));
  }
  return offer;
}
