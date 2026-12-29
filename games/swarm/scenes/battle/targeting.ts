import type { Cell } from '../../rules/grid.ts';

export type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Следующая цель в сторону `direction` от `from`: ближайшая по этой оси, при равенстве —
 * с меньшим сдвигом вбок. Если в ту сторону целей нет — `from`.
 */
export function stepTarget(targets: readonly Cell[], from: Cell, direction: Direction): Cell {
  let best = from;
  let bestScore = Infinity;
  for (const cell of targets) {
    const ahead = distanceAhead(from, cell, direction);
    if (ahead <= 0) continue;
    const aside = direction === 'up' || direction === 'down'
      ? Math.abs(cell.column - from.column)
      : Math.abs(cell.row - from.row);
    // Вбок дальше, чем вперёд, — не в эту сторону, а скорее в соседнюю.
    if (aside > ahead) continue;
    const score = ahead * 100 + aside;
    if (score < bestScore) {
      best = cell;
      bestScore = score;
    }
  }
  return best;
}

function distanceAhead(from: Cell, to: Cell, direction: Direction): number {
  switch (direction) {
    case 'up':
      return from.row - to.row;
    case 'down':
      return to.row - from.row;
    case 'left':
      return from.column - to.column;
    case 'right':
      return to.column - from.column;
  }
}
