import type { Random } from 'age';
import type { Board } from '../rules/Board.ts';
import type { Action, Match } from '../rules/Match.ts';
import { bridgeCells } from '../rules/moves.ts';
import { DARK, KINDS, LIGHT, otherSide, type Kind, type Side } from '../rules/piece.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';

interface BotStyle {
  /**
   * Сколько лучших ходов рассматривать глубже на каждом уровне перебора.
   * Длина списка плюс один — глубина в полуходах.
   */
  readonly widths: readonly number[];
  /** Разброс оценки: чем больше, тем чаще бот ошибается. */
  readonly noise: number;
}

const STYLES: Readonly<Record<Difficulty, BotStyle>> = {
  easy: { widths: [], noise: 24 },
  normal: { widths: [10], noise: 4 },
  hard: { widths: [10, 6], noise: 1 },
};

const WIN = 100_000;

/** Насколько плохо, когда вокруг своей жемчужины столько занятых клеток. */
const SURROUND_COST: readonly number[] = [0, 12, 28, 52, 90, 170, WIN];
/** Ценность фишки, которая может ходить. */
const MOBILE_VALUE: Readonly<Record<Kind, number>> = { pearl: 12, crab: 16, dart: 9, urchin: 8, eel: 20 };
/** В запасе фишка стоит дешевле, чем свободная на поле, но дороже запертой. */
const RESERVE_SHARE = 0.6;
/** Своя фишка сидит на чужой жемчужине. */
const PEARL_COVERED_BONUS = 30;
// С пятью соседями по дну не выскользнуть: проход всегда слишком узкий.
const ENCLOSED_NEIGHBORS = 5;

function sideScore(board: Board, side: Side): number {
  const pearl = board.pearlCell(side);
  let score = pearl === null ? 0 : -SURROUND_COST[board.occupiedNeighbors(pearl)]!;
  if (pearl !== null && board.top(pearl)!.side !== side) score -= PEARL_COVERED_BONUS;
  for (const kind of KINDS) score += board.reserve(side, kind) * MOBILE_VALUE[kind] * RESERVE_SHARE;
  return score;
}

/** Оценка позиции для `side`: больше — лучше. Ходы не строит, поэтому дешёвая. */
function evaluate(board: Board, side: Side): number {
  const result = board.surroundResult();
  if (result === 'draw') return 0;
  if (result !== null) return result === side ? WIN : -WIN;

  const scores = [sideScore(board, LIGHT), sideScore(board, DARK)] as [number, number];
  const bridges = bridgeCells(board);
  for (const cell of board.occupied) {
    const top = board.top(cell)!;
    if (board.height(cell) === 1) {
      if (bridges.has(cell)) continue;
      const slides = top.kind !== 'dart' && top.kind !== 'crab';
      if (slides && board.occupiedNeighbors(cell) >= ENCLOSED_NEIGHBORS) continue;
    }
    scores[top.side] += MOBILE_VALUE[top.kind];
  }
  return scores[side] - scores[otherSide(side)];
}

interface ScoredAction {
  readonly action: Action;
  readonly score: number;
}

/** Все ходы с оценкой сразу после хода, лучшие — первыми. */
function* scoredActions(match: Match, noise: () => number): Generator<void, ScoredAction[]> {
  const side = match.sideToMove;
  const scored: ScoredAction[] = [];
  for (const action of match.legalActions()) {
    match.apply(action);
    scored.push({ action, score: evaluate(match.board, side) + noise() });
    match.undo();
    yield;
  }
  return scored.sort((a, b) => b.score - a.score);
}

const noNoise = () => 0;

function isDecided(score: number): boolean {
  return Math.abs(score) > WIN / 2;
}

/** Лучшая оценка для того, чей ход (negamax с отсечением). */
function* search(match: Match, widths: readonly number[], alpha: number, beta: number): Generator<void, number> {
  const scored = yield* scoredActions(match, noNoise);
  const [width, ...deeper] = widths;
  if (width === undefined || isDecided(scored[0]!.score)) return scored[0]!.score;

  let best = -Infinity;
  for (const { action } of scored.slice(0, width)) {
    match.apply(action);
    const score = -(yield* search(match, deeper, -beta, -Math.max(alpha, best)));
    match.undo();
    best = Math.max(best, score);
    if (best >= beta) break;
  }
  return best;
}

/**
 * Выбор хода. Генератор: каждый `yield` — одна оценённая позиция, чтобы
 * сцена растянула перебор на несколько кадров. `match` во время перебора
 * меняется, поэтому передавать нужно копию.
 */
export function* chooseAction(match: Match, difficulty: Difficulty, random: Random): Generator<void, Action> {
  const { widths, noise } = STYLES[difficulty];
  const randomNoise = () => (random.next() - 0.5) * noise;
  const scored = yield* scoredActions(match, randomNoise);
  const first = scored[0]!;
  const [width, ...deeper] = widths;
  // Победа в один ход: разброс меньше, чем цена победы, так что она всегда первая.
  if (width === undefined || scored.length === 1 || first.score > WIN / 2) return first.action;

  let best: ScoredAction = { action: first.action, score: -Infinity };
  for (const { action } of scored.slice(0, width)) {
    match.apply(action);
    const reply = yield* search(match, deeper, -Infinity, -best.score);
    match.undo();
    const score = -reply + randomNoise();
    if (score > best.score) best = { action, score };
  }
  return best.action;
}
