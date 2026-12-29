import { ACE, rankLabel, rankName, rankPlural, type Card } from '../entities/card.ts';

/** Категории комбинаций по старшинству: больше — сильнее. */
export const HandCategory = {
  HighCard: 0,
  Pair: 1,
  TwoPair: 2,
  ThreeOfAKind: 3,
  Straight: 4,
  Flush: 5,
  FullHouse: 6,
  FourOfAKind: 7,
  StraightFlush: 8,
} as const;
export type HandCategory = (typeof HandCategory)[keyof typeof HandCategory];

/** Оценка лучшей пятёрки. Сравнивается по категории, затем по `ranks` слева направо. */
export interface HandValue {
  readonly category: HandCategory;
  /** Ранги для сравнения внутри категории: сначала группы (каре, сет, пары), потом кикеры. */
  readonly ranks: readonly number[];
  /** Пять карт, из которых собрана комбинация. */
  readonly cards: readonly Card[];
}

/** > 0 — `a` сильнее, < 0 — слабее, 0 — равны (делёж банка). */
export function compareHands(a: HandValue, b: HandValue): number {
  if (a.category !== b.category) return a.category - b.category;
  for (let i = 0; i < a.ranks.length; i++) {
    const diff = a.ranks[i]! - b.ranks[i]!;
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Старшая карта стрита или 0. Колесо A-2-3-4-5 — стрит до пятёрки. */
function straightHigh(ranksDesc: readonly number[]): number {
  const unique = [...new Set(ranksDesc)];
  if (unique.length !== 5) return 0;
  if (unique[0]! - unique[4]! === 4) return unique[0]!;
  if (unique[0] === ACE && unique[1] === 5) return 5;
  return 0;
}

function evaluateFive(cards: readonly Card[]): HandValue {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((card) => card.rank);
  const isFlush = sorted.every((card) => card.suit === sorted[0]!.suit);
  const high = straightHigh(ranks);

  if (high > 0) {
    // В колесе туз встаёт в конец: 5-4-3-2-A.
    const ordered = high === 5 ? [...sorted.slice(1), sorted[0]!] : sorted;
    return { category: isFlush ? HandCategory.StraightFlush : HandCategory.Straight, ranks: [high], cards: ordered };
  }

  const counts = new Map<number, number>();
  for (const rank of ranks) counts.set(rank, (counts.get(rank) ?? 0) + 1);
  // Группы: сначала по размеру, при равенстве — по рангу.
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const groupRanks = groups.map(([rank]) => rank);
  const ordered = groupRanks.flatMap((rank) => sorted.filter((card) => card.rank === rank));
  const sizes = groups.map(([, count]) => count);

  let category: HandCategory;
  if (sizes[0] === 4) category = HandCategory.FourOfAKind;
  else if (sizes[0] === 3 && sizes[1] === 2) category = HandCategory.FullHouse;
  else if (isFlush) category = HandCategory.Flush;
  else if (sizes[0] === 3) category = HandCategory.ThreeOfAKind;
  else if (sizes[0] === 2 && sizes[1] === 2) category = HandCategory.TwoPair;
  else if (sizes[0] === 2) category = HandCategory.Pair;
  else category = HandCategory.HighCard;

  return { category, ranks: groupRanks, cards: ordered };
}

/** Лучшая пятёрка из 5–7 карт (две карты игрока и общие). */
export function bestHand(cards: readonly Card[]): HandValue {
  if (cards.length < 5) throw new Error(`bestHand: нужно хотя бы 5 карт, а не ${cards.length}`);
  let best: HandValue | null = null;
  const n = cards.length;
  // Все пятёрки = все способы выбросить n - 5 карт; при 7 картах это 21 вариант.
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        for (let d = c + 1; d < n; d++) {
          for (let e = d + 1; e < n; e++) {
            const value = evaluateFive([cards[a]!, cards[b]!, cards[c]!, cards[d]!, cards[e]!]);
            if (best === null || compareHands(value, best) > 0) best = value;
          }
        }
      }
    }
  }
  return best!;
}

/** Имя комбинации для экрана: «PAIR OF KINGS», «FLUSH, A HIGH». */
export function describeHand(hand: HandValue): string {
  const [first = 0, second = 0] = hand.ranks;
  switch (hand.category) {
    case HandCategory.HighCard:
      return `${rankName(first)} HIGH`;
    case HandCategory.Pair:
      return `PAIR OF ${rankPlural(first)}`;
    case HandCategory.TwoPair:
      return `TWO PAIR, ${rankLabel(first)} AND ${rankLabel(second)}`;
    case HandCategory.ThreeOfAKind:
      return `THREE ${rankPlural(first)}`;
    case HandCategory.Straight:
      return `STRAIGHT, ${rankLabel(first)} HIGH`;
    case HandCategory.Flush:
      return `FLUSH, ${rankLabel(first)} HIGH`;
    case HandCategory.FullHouse:
      return `FULL HOUSE, ${rankLabel(first)} OVER ${rankLabel(second)}`;
    case HandCategory.FourOfAKind:
      return `FOUR ${rankPlural(first)}`;
    case HandCategory.StraightFlush:
      return first === ACE ? 'ROYAL FLUSH' : `STRAIGHT FLUSH, ${rankLabel(first)} HIGH`;
  }
}

/** Комбинация из 2–4 карт без стритов и флешей: пары, сет, каре. Для префлопа и подсказок. */
export function describePartial(cards: readonly Card[]): string {
  const counts = new Map<number, number>();
  for (const card of cards) counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const [rank, count] = groups[0]!;
  if (count === 2) return `PAIR OF ${rankPlural(rank)}`;
  return `${rankName(rank)} HIGH`;
}
