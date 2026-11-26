import type { Level, Point } from './level.ts';

export interface Direction {
  readonly dx: number;
  readonly dy: number;
}

export interface Move {
  readonly direction: Direction;
  // Индекс сдвинутого ящика в `boxes` или null, если игрок шагнул на пустой пол.
  readonly pushedBox: number | null;
}

export class Board {
  readonly level: Level;
  private playerPos: Point;
  private readonly boxPositions: Point[];

  constructor(level: Level) {
    this.level = level;
    this.playerPos = level.player;
    this.boxPositions = [...level.boxes];
  }

  get player(): Point {
    return this.playerPos;
  }

  get boxes(): readonly Point[] {
    return this.boxPositions;
  }

  canMove({ dx, dy }: Direction): boolean {
    const next = { x: this.playerPos.x + dx, y: this.playerPos.y + dy };
    if (this.isWall(next)) return false;
    if (this.boxIndexAt(next) === -1) return true;
    const behind = { x: next.x + dx, y: next.y + dy };
    return !this.isWall(behind) && this.boxIndexAt(behind) === -1;
  }

  tryMove(direction: Direction): Move | null {
    if (!this.canMove(direction)) return null;

    const { dx, dy } = direction;
    const next = { x: this.playerPos.x + dx, y: this.playerPos.y + dy };
    const boxIndex = this.boxIndexAt(next);
    if (boxIndex !== -1) this.boxPositions[boxIndex] = { x: next.x + dx, y: next.y + dy };

    this.playerPos = next;
    return { direction, pushedBox: boxIndex === -1 ? null : boxIndex };
  }

  isSolved(): boolean {
    return this.boxPositions.every((box) => this.isTarget(box));
  }

  isTarget({ x, y }: Point): boolean {
    return this.level.targets[y * this.level.width + x] ?? false;
  }

  private isWall({ x, y }: Point): boolean {
    return this.level.tiles[y * this.level.width + x] !== 'floor';
  }

  private boxIndexAt({ x, y }: Point): number {
    return this.boxPositions.findIndex((box) => box.x === x && box.y === y);
  }
}
