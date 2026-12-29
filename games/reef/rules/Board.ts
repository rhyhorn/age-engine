import { DIRECTIONS, neighbor, type Cell } from './hex.ts';
import { DARK, KINDS, LIGHT, PIECE_COUNT, type Kind, type Piece, type Side } from '../entities/piece.ts';

/** Фишки на поле (стопками) и в запасе. Правил ходов не знает. */
export class Board {
  // Пустых стопок в Map нет: занятые клетки — это её ключи.
  private readonly stacks = new Map<Cell, Piece[]>();
  private readonly reserves: readonly [Record<Kind, number>, Record<Kind, number>] = [
    { ...PIECE_COUNT },
    { ...PIECE_COUNT },
  ];
  private readonly pearls: [Cell | null, Cell | null] = [null, null];

  get occupied(): Iterable<Cell> {
    return this.stacks.keys();
  }

  get size(): number {
    return this.stacks.size;
  }

  isOccupied(cell: Cell): boolean {
    return this.stacks.has(cell);
  }

  /** Фишки в клетке снизу вверх. */
  stack(cell: Cell): readonly Piece[] {
    return this.stacks.get(cell) ?? [];
  }

  height(cell: Cell): number {
    return this.stacks.get(cell)?.length ?? 0;
  }

  top(cell: Cell): Piece | undefined {
    return this.stacks.get(cell)?.at(-1);
  }

  reserve(side: Side, kind: Kind): number {
    return this.reserves[side][kind];
  }

  /** Где жемчужина стороны; `null` — ещё в запасе. */
  pearlCell(side: Side): Cell | null {
    return this.pearls[side];
  }

  put(cell: Cell, piece: Piece): void {
    const stack = this.stacks.get(cell);
    if (stack) stack.push(piece);
    else this.stacks.set(cell, [piece]);
    if (piece.kind === 'pearl') this.pearls[piece.side] = cell;
  }

  /** Снять верхнюю фишку. */
  take(cell: Cell): Piece {
    const stack = this.stacks.get(cell);
    const piece = stack?.pop();
    if (!stack || !piece) throw new Error('Клетка пуста');
    if (stack.length === 0) this.stacks.delete(cell);
    if (piece.kind === 'pearl') this.pearls[piece.side] = null;
    return piece;
  }

  changeReserve(side: Side, kind: Kind, delta: number): void {
    this.reserves[side][kind] += delta;
  }

  occupiedNeighbors(cell: Cell): number {
    let count = 0;
    for (const direction of DIRECTIONS) {
      if (this.stacks.has(neighbor(cell, direction))) count++;
    }
    return count;
  }

  /** Одинаковые строки — одинаковые позиции (без учёта того, чей ход). */
  signature(): string {
    return [...this.stacks]
      .sort(([a], [b]) => a - b)
      .map(([cell, stack]) => `${cell}:${stack.map(({ side, kind }) => `${side}${KINDS.indexOf(kind)}`).join('')}`)
      .join(' ');
  }

  isPearlSurrounded(side: Side): boolean {
    const cell = this.pearls[side];
    return cell !== null && this.occupiedNeighbors(cell) === DIRECTIONS.length;
  }

  /** Проверка окружения обеих жемчужин: выиграла сторона, ничья или игра идёт. */
  surroundResult(): Side | 'draw' | null {
    const lightLost = this.isPearlSurrounded(LIGHT);
    const darkLost = this.isPearlSurrounded(DARK);
    if (lightLost && darkLost) return 'draw';
    if (lightLost) return DARK;
    return darkLost ? LIGHT : null;
  }
}
