import type { Level, Point } from './level.ts';

export interface Direction {
  readonly dx: number;
  readonly dy: number;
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

  tryMove({ dx, dy }: Direction): boolean {
    const next = { x: this.playerPos.x + dx, y: this.playerPos.y + dy };
    if (this.isWall(next)) return false;

    const boxIndex = this.boxIndexAt(next);
    if (boxIndex !== -1) {
      const behind = { x: next.x + dx, y: next.y + dy };
      if (this.isWall(behind) || this.boxIndexAt(behind) !== -1) return false;
      this.boxPositions[boxIndex] = behind;
    }

    this.playerPos = next;
    return true;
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
