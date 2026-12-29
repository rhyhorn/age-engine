import type { Board } from './Board.ts';
import { DIRECTIONS, ORIGIN, neighbor, sideCells, type Cell } from './hex.ts';
import type { Side } from '../entities/piece.ts';

const URCHIN_STEPS = 3;

/**
 * Клетки, без которых риф распадётся на части (точки сочленения графа).
 * Одиночную фишку с такой клетки уводить нельзя.
 */
export function bridgeCells(board: Board): Set<Cell> {
  const bridges = new Set<Cell>();
  const order = new Map<Cell, number>();

  // Возвращает самый ранний номер обхода, до которого достаёт поддерево.
  function visit(cell: Cell, parent: Cell | null): number {
    const own = order.size;
    order.set(cell, own);
    let lowest = own;
    let children = 0;
    for (const direction of DIRECTIONS) {
      const next = neighbor(cell, direction);
      if (next === parent || !board.isOccupied(next)) continue;
      const seen = order.get(next);
      if (seen !== undefined) {
        lowest = Math.min(lowest, seen);
        continue;
      }
      children++;
      const reach = visit(next, cell);
      lowest = Math.min(lowest, reach);
      if (parent !== null && reach >= own) bridges.add(cell);
    }
    if (parent === null && children > 1) bridges.add(cell);
    return lowest;
  }

  for (const start of board.occupied) {
    visit(start, null);
    break;
  }
  return bridges;
}

/**
 * Куда фишка на дне может сдвинуться на один шаг. Ровно одна из двух боковых
 * клеток занята: две — проход слишком узкий, ни одной — фишка оторвётся от рифа.
 * Самой фишки на поле уже быть не должно.
 */
export function slideSteps(board: Board, from: Cell): Cell[] {
  const steps: Cell[] = [];
  for (const direction of DIRECTIONS) {
    const to = neighbor(from, direction);
    if (board.isOccupied(to)) continue;
    const [left, right] = sideCells(from, direction);
    if (board.isOccupied(left) !== board.isOccupied(right)) steps.push(to);
  }
  return steps;
}

/** Шаг краба: как slideSteps, но с подъёмом и спуском. */
function climbSteps(board: Board, from: Cell): Cell[] {
  const steps: Cell[] = [];
  const fromHeight = board.height(from);
  for (const direction of DIRECTIONS) {
    const to = neighbor(from, direction);
    const level = Math.max(fromHeight, board.height(to));
    const [left, right] = sideCells(from, direction);
    const lower = Math.min(board.height(left), board.height(right));
    const higher = Math.max(board.height(left), board.height(right));
    const isBlocked = lower > level;
    const losesContact = level === 0 && higher === 0;
    if (!isBlocked && !losesContact) steps.push(to);
  }
  return steps;
}

function leapTargets(board: Board, from: Cell): Cell[] {
  const targets: Cell[] = [];
  for (const direction of DIRECTIONS) {
    let cell = neighbor(from, direction);
    if (!board.isOccupied(cell)) continue;
    while (board.isOccupied(cell)) cell = neighbor(cell, direction);
    targets.push(cell);
  }
  return targets;
}

function crawlTargets(board: Board, from: Cell): Cell[] {
  const targets = new Set<Cell>();
  function crawl(path: readonly Cell[]): void {
    const last = path.at(-1)!;
    if (path.length > URCHIN_STEPS) {
      targets.add(last);
      return;
    }
    for (const next of slideSteps(board, last)) {
      if (!path.includes(next)) crawl([...path, next]);
    }
  }
  crawl([from]);
  return [...targets];
}

function swimTargets(board: Board, from: Cell): Cell[] {
  const reached = new Set<Cell>([from]);
  for (const cell of reached) {
    for (const next of slideSteps(board, cell)) reached.add(next);
  }
  reached.delete(from);
  return [...reached];
}

/**
 * Куда может пойти верхняя фишка клетки. `bridges` — результат bridgeCells
 * для этой же позиции: он один на все фишки.
 */
export function moveTargets(board: Board, from: Cell, bridges: ReadonlySet<Cell>): Cell[] {
  if (board.height(from) === 1 && bridges.has(from)) return [];
  // На время расчёта фишка снята: сама себе она не опора и не стена.
  const piece = board.take(from);
  let targets: Cell[];
  switch (piece.kind) {
    case 'pearl':
      targets = slideSteps(board, from);
      break;
    case 'crab':
      targets = climbSteps(board, from);
      break;
    case 'dart':
      targets = leapTargets(board, from);
      break;
    case 'urchin':
      targets = crawlTargets(board, from);
      break;
    case 'eel':
      targets = swimTargets(board, from);
      break;
  }
  board.put(from, piece);
  return targets;
}

/** Куда сторона может выставить фишку из запаса. */
export function placementTargets(board: Board, side: Side): Cell[] {
  if (board.size === 0) return [ORIGIN];
  if (board.size === 1) return DIRECTIONS.map((direction) => neighbor(ORIGIN, direction));

  const targets = new Set<Cell>();
  const rejected = new Set<Cell>();
  for (const cell of board.occupied) {
    const isOwn = board.top(cell)!.side === side;
    for (const direction of DIRECTIONS) {
      const next = neighbor(cell, direction);
      if (board.isOccupied(next)) continue;
      (isOwn ? targets : rejected).add(next);
    }
  }
  return [...targets].filter((cell) => !rejected.has(cell));
}

/**
 * Путь фишки от `from` до `to` для анимации. Угорь и ёж огибают риф по
 * клеткам, остальные двигаются напрямую.
 */
export function movePath(board: Board, from: Cell, to: Cell): Cell[] {
  const piece = board.take(from);
  const path = piece.kind === 'eel' || piece.kind === 'urchin' ? slidePath(board, from, to, piece.kind) : null;
  board.put(from, piece);
  return path ?? [from, to];
}

function slidePath(board: Board, from: Cell, to: Cell, kind: 'eel' | 'urchin'): Cell[] | null {
  // Очередь путей по возрастанию длины: первый подходящий — кратчайший.
  const queue: Cell[][] = [[from]];
  const visited = new Set<Cell>([from]);
  for (const path of queue) {
    const last = path.at(-1)!;
    const isComplete = kind === 'eel' || path.length === URCHIN_STEPS + 1;
    if (last === to && isComplete) return path;
    if (kind === 'urchin' && isComplete) continue;
    for (const next of slideSteps(board, last)) {
      if (path.includes(next)) continue;
      // Ежу нужны ровно три шага, поэтому к клетке годится и не первый путь.
      if (kind === 'eel') {
        if (visited.has(next)) continue;
        visited.add(next);
      }
      queue.push([...path, next]);
    }
  }
  return null;
}
