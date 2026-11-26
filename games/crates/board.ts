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
  // Сделанные ходы по порядку. Ход обратим: игрок и сдвинутый ящик
  // возвращаются на клетку назад, поэтому хранить снимки поля не нужно.
  private readonly history: Move[] = [];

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
    const move = { direction, pushedBox: boxIndex === -1 ? null : boxIndex };
    this.history.push(move);
    return move;
  }

  // Отменяет последний ход и возвращает его (поле уже в состоянии до хода)
  // или null, если отменять нечего.
  undo(): Move | null {
    const move = this.history.pop();
    if (!move) return null;
    const { dx, dy } = move.direction;
    this.playerPos = { x: this.playerPos.x - dx, y: this.playerPos.y - dy };
    if (move.pushedBox !== null) {
      const box = this.boxPositions[move.pushedBox]!;
      this.boxPositions[move.pushedBox] = { x: box.x - dx, y: box.y - dy };
    }
    return move;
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
