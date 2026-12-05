import { clamp, type Random } from 'age';
import { ACE, KING, type Card } from '../cards/card.ts';
import { HandCategory, bestHand } from '../cards/handRank.ts';
import type { Action, Table } from '../table/table.ts';

/** Характер бота: всё от 0 до 1. */
export interface BotStyle {
  /** Как охотно играет слабые руки. */
  readonly looseness: number;
  /** Как охотно рейзит вместо колла. */
  readonly aggression: number;
  /** Как часто ставит без руки, когда можно чекнуть. */
  readonly bluff: number;
}

/** Сила стартовой руки 0..1 по упрощённой формуле Чена. */
function preflopStrength([a, b]: readonly Card[]): number {
  const high = Math.max(a!.rank, b!.rank);
  const low = Math.min(a!.rank, b!.rank);
  const value = (rank: number) => (rank === ACE ? 10 : rank === KING ? 8 : rank >= 11 ? rank - 5 : rank / 2);
  let score = value(high);
  if (high === low) score = Math.max(5, score * 2);
  if (a!.suit === b!.suit) score += 2;
  const gap = high - low - 1;
  if (high !== low) score -= gap <= 0 ? 0 : gap === 1 ? 1 : gap === 2 ? 2 : gap === 3 ? 4 : 5;
  if (high !== low && gap <= 1 && high < 12) score += 1;
  return clamp(score / 20, 0, 1);
}

// Базовая сила по категории; пары и две пары уточняются ниже.
const CATEGORY_STRENGTH: Record<HandCategory, number> = {
  [HandCategory.HighCard]: 0.08,
  [HandCategory.Pair]: 0.4,
  [HandCategory.TwoPair]: 0.66,
  [HandCategory.ThreeOfAKind]: 0.76,
  [HandCategory.Straight]: 0.83,
  [HandCategory.Flush]: 0.87,
  [HandCategory.FullHouse]: 0.94,
  [HandCategory.FourOfAKind]: 0.98,
  [HandCategory.StraightFlush]: 1,
};

/** Сколько пар/сетов лежит на самом борде — такая «комбинация» есть у всех. */
function boardMatches(board: readonly Card[]): number {
  const counts = new Map<number, number>();
  for (const card of board) counts.set(card.rank, (counts.get(card.rank) ?? 0) + 1);
  return [...counts.values()].filter((count) => count >= 2).length;
}

function hasFlushDraw(hole: readonly Card[], board: readonly Card[]): boolean {
  return hole.some((own) => [...hole, ...board].filter((card) => card.suit === own.suit).length === 4);
}

function hasStraightDraw(cards: readonly Card[]): boolean {
  const ranks = new Set(cards.map((card) => card.rank));
  if (ranks.has(ACE)) ranks.add(1);
  for (let low = 1; low <= 10; low++) {
    let present = 0;
    for (let r = low; r < low + 5; r++) if (ranks.has(r)) present++;
    if (present === 4) return true;
  }
  return false;
}

function postflopStrength(hole: readonly Card[], board: readonly Card[]): number {
  const hand = bestHand([...hole, ...board]);
  let strength = CATEGORY_STRENGTH[hand.category];
  const topBoard = Math.max(...board.map((card) => card.rank));
  const holeRanks = hole.map((card) => card.rank);

  if (hand.category === HandCategory.Pair) {
    const pairRank = hand.ranks[0]!;
    if (!holeRanks.includes(pairRank)) strength = 0.15; // пара на борде
    else if (pairRank >= topBoard) strength = 0.55; // верхняя пара или оверпара
    else strength = 0.36;
  } else if (hand.category === HandCategory.TwoPair && boardMatches(board) >= 1) {
    strength = 0.45; // одна из пар — общая
  } else if (hand.category === HandCategory.ThreeOfAKind && !holeRanks.includes(hand.ranks[0]!)) {
    strength = 0.3; // сет целиком на борде
  } else if (hand.category === HandCategory.HighCard && holeRanks.includes(ACE)) {
    strength = 0.14;
  }

  if (board.length < 5) {
    if (hasFlushDraw(hole, board)) strength += 0.16;
    if (hasStraightDraw([...hole, ...board])) strength += 0.1;
  }
  return clamp(strength, 0, 1);
}

function roundTo(amount: number, step: number): number {
  return Math.max(step, Math.round(amount / step) * step);
}

/** Решение бота, чей ход за столом. */
export function chooseBotAction(table: Table, style: BotStyle, random: Random): Action {
  const seat = table.current;
  const me = table.players[seat]!;
  const options = table.options();
  const { big } = table.blinds;
  const opponents = table.players.filter((_, i) => i !== seat && table.isInHand(i)).length;
  const isPreflop = table.board.length === 0;

  let strength = isPreflop ? preflopStrength(me.hole) : postflopStrength(me.hole, table.board);
  strength -= 0.04 * (opponents - 1);
  // Случайный разброс, чтобы один и тот же бот не был предсказуемым.
  strength += (random.next() - 0.5) * 0.1;

  const pot = table.totalPot;
  const potOdds = options.toCall / (pot + options.toCall);
  const raiseLine = (isPreflop ? 0.55 : 0.68) - style.aggression * 0.15;
  const callLine = isPreflop ? 0.3 - style.looseness * 0.2 : potOdds + 0.08 - style.looseness * 0.1;
  const tooManyRaises = table.raisesThisStreet >= 3;

  const raiseTo = (fraction: number): Action => {
    const target = table.currentBet + roundTo(pot * fraction, big);
    return { kind: 'raise', to: clamp(target, options.minRaiseTo, options.maxRaiseTo) };
  };

  if (options.canRaise && strength >= raiseLine && (!tooManyRaises || strength > 0.92)) {
    if (strength > 0.9 && random.next() < 0.25) return { kind: 'raise', to: options.maxRaiseTo };
    return raiseTo(0.5 + random.next() * 0.5);
  }
  if (options.toCall === 0) {
    if (options.canRaise && random.next() < style.bluff) return raiseTo(0.5);
    return { kind: 'check' };
  }
  // Большая ставка относительно стека — нужна рука получше.
  const isCommitting = options.toCall > me.stack * 0.4;
  const needed = isCommitting ? Math.max(callLine, 0.55) : callLine;
  const isCheapBlindCall = isPreflop && options.toCall <= big && strength > 0.15;
  if (strength >= needed || isCheapBlindCall) return { kind: 'call' };
  return { kind: 'fold' };
}
