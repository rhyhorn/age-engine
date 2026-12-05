export const SUITS = ['clubs', 'diamonds', 'hearts', 'spades'] as const;
export type Suit = (typeof SUITS)[number];

export const JACK = 11;
export const QUEEN = 12;
export const KING = 13;
export const ACE = 14;
export const RANKS_PER_SUIT = 13;

/** Карта: ранг 2..14 (туз — 14) и масть. */
export interface Card {
  readonly rank: number;
  readonly suit: Suit;
}

export function isRed(suit: Suit): boolean {
  return suit === 'diamonds' || suit === 'hearts';
}

/** Номер карты 0..51: масть по порядку SUITS, внутри — ранги от двойки. По нему ищут спрайт. */
export function cardIndex(card: Card): number {
  return SUITS.indexOf(card.suit) * RANKS_PER_SUIT + card.rank - 2;
}

const RANK_LABELS: Record<number, string> = { [JACK]: 'J', [QUEEN]: 'Q', [KING]: 'K', [ACE]: 'A' };

/** Обозначение ранга на карте: 2..10, J, Q, K, A. */
export function rankLabel(rank: number): string {
  return RANK_LABELS[rank] ?? String(rank);
}

const RANK_NAMES = ['TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'JACK', 'QUEEN', 'KING', 'ACE'];
const RANK_PLURALS = ['TWOS', 'THREES', 'FOURS', 'FIVES', 'SIXES', 'SEVENS', 'EIGHTS', 'NINES', 'TENS', 'JACKS', 'QUEENS', 'KINGS', 'ACES'];

export function rankName(rank: number): string {
  return RANK_NAMES[rank - 2]!;
}

export function rankPlural(rank: number): string {
  return RANK_PLURALS[rank - 2]!;
}

/** Колода из 52 карт по порядку. */
export function newDeck(): Card[] {
  return SUITS.flatMap((suit) => Array.from({ length: RANKS_PER_SUIT }, (_, i) => ({ rank: i + 2, suit })));
}

export function sameCard(a: Card, b: Card): boolean {
  return a.rank === b.rank && a.suit === b.suit;
}
