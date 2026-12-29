import { Camera, clamp, type Point } from 'age';
import type { Board } from '../../rules/Board.ts';
import type { Cell } from '../../rules/hex.ts';
import { HEX_HEIGHT, HEX_WIDTH, VIEW, cellCenter } from '../../ui/layout.ts';

const FOLLOW_SPEED = 0.15;
const VIEW_CENTER: Point = { x: (VIEW.left + VIEW.right) / 2, y: (VIEW.top + VIEW.bottom) / 2 };
// Ближе к краю курсор не подходит: видно соседние клетки.
const REACH: Point = {
  x: (VIEW.right - VIEW.left) / 2 - HEX_WIDTH,
  y: (VIEW.bottom - VIEW.top) / 2 - HEX_HEIGHT,
};

/** Держит риф по центру, а если он не помещается — сдвигается к курсору. */
export class BoardCamera {
  private center: Point = { x: 0, y: 0 };

  update(board: Board, cursor: Cell): void {
    const target = this.target(board, cursor);
    this.center = {
      x: this.center.x + (target.x - this.center.x) * FOLLOW_SPEED,
      y: this.center.y + (target.y - this.center.y) * FOLLOW_SPEED,
    };
  }

  /** Камера с целым сдвигом, чтобы плитки не дрожали друг относительно друга. */
  get camera(): Camera {
    return new Camera({
      x: Math.round(this.center.x - VIEW_CENTER.x),
      y: Math.round(this.center.y - VIEW_CENTER.y),
    });
  }

  private target(board: Board, cursor: Cell): Point {
    const centers = [...board.occupied].map(cellCenter);
    if (centers.length === 0) return { x: 0, y: 0 };
    const xs = centers.map(({ x }) => x);
    const ys = centers.map(({ y }) => y);
    const at = cellCenter(cursor);
    return {
      x: clamp((Math.min(...xs) + Math.max(...xs)) / 2, at.x - REACH.x, at.x + REACH.x),
      y: clamp((Math.min(...ys) + Math.max(...ys)) / 2, at.y - REACH.y, at.y + REACH.y),
    };
  }
}
