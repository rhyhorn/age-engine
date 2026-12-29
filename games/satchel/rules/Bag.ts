import { wrap } from 'age';
import { ITEMS, type ItemId } from '../entities/items.ts';
import { closeStrip, REEL_COUNT, type Cell } from './SlotMachine.ts';
import type { SymbolId } from '../entities/symbols/symbols.ts';

/** Столбец рюкзака — лента одного барабана. */
export const BAG_COLUMNS = REEL_COUNT;
export const BAG_ROWS = 6;

/** Предмет в руке или в добыче: где лежит, ещё не решено. */
export interface TurnedItem {
  readonly id: ItemId;
  /** Сколько раз повёрнут на четверть по часовой стрелке: от 0 до 3. */
  readonly turns: number;
}

/** Предмет в рюкзаке; (x, y) — левый верхний угол его фигуры после поворота. */
export interface PackedItem extends TurnedItem {
  readonly x: number;
  readonly y: number;
}

export interface ItemCell {
  readonly x: number;
  readonly y: number;
  readonly symbol: SymbolId;
}

export interface ItemShape {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly ItemCell[];
}

/** Фигура повёрнутого предмета; клетки — от его левого верхнего угла. */
export function shapeOf({ id, turns }: TurnedItem): ItemShape {
  let rows: readonly (readonly Cell[])[] = ITEMS[id].shape;
  for (let turn = 0; turn < turns; turn++) rows = turnClockwise(rows);
  const cells = rows.flatMap((row, y) => row.flatMap((symbol, x) => (symbol ? [{ x, y, symbol }] : [])));
  return { width: rows[0]!.length, height: rows.length, cells };
}

function turnClockwise(rows: readonly (readonly Cell[])[]): Cell[][] {
  return rows[0]!.map((_, x) => rows.map((_, y) => rows[rows.length - 1 - y]![x]!));
}

export function turn<Item extends TurnedItem>(item: Item, step: 1 | -1): Item {
  return { ...item, turns: wrap(item.turns + step, 4) };
}

/** Клетки рюкзака, которые занимает предмет. */
export function packedCells(item: PackedItem): ItemCell[] {
  return shapeOf(item).cells.map(({ x, y, symbol }) => ({ x: item.x + x, y: item.y + y, symbol }));
}

/** Рюкзак: предметы не перекрываются и не выходят за края. */
export class Bag {
  private packed: PackedItem[];

  constructor(items: readonly PackedItem[]) {
    this.packed = [...items];
  }

  get items(): readonly PackedItem[] {
    return this.packed;
  }

  /** Символы барабанов: по столбцу на каждый. */
  get strips(): Cell[][] {
    const columns = Array.from({ length: BAG_COLUMNS }, () => Array<Cell>(BAG_ROWS).fill(null));
    for (const item of this.packed) {
      for (const { x, y, symbol } of packedCells(item)) columns[x]![y] = symbol;
    }
    return columns.map(closeStrip);
  }

  itemAt(x: number, y: number): PackedItem | undefined {
    return this.packed.find((item) => packedCells(item).some((cell) => cell.x === x && cell.y === y));
  }

  /** Предметы, на которые лёг бы этот; null — он не помещается в рюкзак и пустой. */
  blockers(item: PackedItem): PackedItem[] | null {
    const cells = packedCells(item);
    if (cells.some(({ x, y }) => x < 0 || y < 0 || x >= BAG_COLUMNS || y >= BAG_ROWS)) return null;
    return [...new Set(cells.map(({ x, y }) => this.itemAt(x, y)).filter((found) => found !== undefined))];
  }

  /** Положить предмет на свободное место. */
  add(item: PackedItem): void {
    this.packed.push(item);
  }

  remove(item: PackedItem): void {
    this.packed = this.packed.filter((other) => other !== item);
  }
}
