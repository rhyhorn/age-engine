import type { Fighter } from '../entities/fighters/fighter.ts';

export const CELL_COUNT = 5;

/** Линия клеток и бойцы на ней. В одной клетке — не больше одного бойца. */
export class Lane {
  readonly cellCount: number;
  readonly fighters: Fighter[] = [];

  constructor(cellCount = CELL_COUNT) {
    this.cellCount = cellCount;
  }

  contains(cell: number): boolean {
    return cell >= 0 && cell < this.cellCount;
  }

  fighterAt(cell: number): Fighter | undefined {
    return this.fighters.find((fighter) => fighter.cell === cell);
  }

  isFree(cell: number): boolean {
    return this.contains(cell) && this.fighterAt(cell) === undefined;
  }

  freeCells(): number[] {
    const cells: number[] = [];
    for (let i = 0; i < this.cellCount; i++) {
      if (this.isFree(i)) cells.push(i);
    }
    return cells;
  }

  remove(fighter: Fighter): void {
    const index = this.fighters.indexOf(fighter);
    if (index !== -1) this.fighters.splice(index, 1);
  }
}
