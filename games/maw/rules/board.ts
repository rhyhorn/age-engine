import type { Random } from 'age';

/** Поле 4×4. Клетки нумеруются построчно: index = row * BOARD_SIZE + col. */
export const BOARD_SIZE = 4;

export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE;

/** Сколько ходов нужно сделать на уровне, чтобы открылась дверь выхода. */
export const REQUIRED_MOVES = 5;

/**
 * Насколько вероятнее игрок попадёт на клетку, чем на другие свободные клетки её ряда: клетка
 * с весом 1.5 в полтора раза вероятнее клетки с весом 1.
 */
export type CellWeight = (index: number) => number;

export const EQUAL_WEIGHT: CellWeight = () => 1;

export function rowOf(index: number): number {
  return Math.floor(index / BOARD_SIZE);
}

export function colOf(index: number): number {
  return index % BOARD_SIZE;
}

/** Клетки ряда слева направо. */
export function getRowCells(row: number): number[] {
  return Array.from({ length: BOARD_SIZE }, (_, col) => row * BOARD_SIZE + col);
}

/** Логика поля без графики: где стоит игрок и где он уже побывал. */
export class Board {
  /** Клетка игрока; null, пока он не вошёл ни в один ряд. */
  playerIndex: number | null = null;
  /** Клетки, где игрок уже был, включая текущую. Войти в них снова нельзя. */
  readonly visited = new Set<number>();
  /** Ходы на этом уровне — не больше `REQUIRED_MOVES`. */
  moves = 0;

  /** Дверь открыта, когда сделаны все нужные ходы. */
  get isExitOpen(): boolean {
    return this.moves >= REQUIRED_MOVES;
  }

  /** Свободные клетки ряда. */
  availableCells(row: number): number[] {
    return getRowCells(row).filter((index) => !this.visited.has(index));
  }

  hasFreeCells(): boolean {
    return this.visited.size < CELL_COUNT;
  }

  /**
   * Свободные клетки ряда с весами для `Random.pickWeighted`. Отрицательный вес считается нулём, а если
   * ни у одной клетки нет веса, все равновероятны — чтобы в ряд всё равно можно было войти.
   */
  weightedCells(row: number, weightOf: CellWeight = EQUAL_WEIGHT): { index: number; weight: number }[] {
    const cells = this.availableCells(row).map((index) => ({
      index,
      weight: Math.max(0, weightOf(index)),
    }));
    if (cells.some(({ weight }) => weight > 0)) return cells;
    return cells.map(({ index }) => ({ index, weight: 1 }));
  }

  /** Шанс (0..1) попасть на клетку, выбрав её ряд. У посещённой клетки — 0. */
  cellChance(index: number, weightOf: CellWeight = EQUAL_WEIGHT): number {
    const cells = this.weightedCells(rowOf(index), weightOf);
    const cell = cells.find((entry) => entry.index === index);
    if (!cell) return 0;
    return cell.weight / cells.reduce((sum, entry) => sum + entry.weight, 0);
  }

  /**
   * Клетка ряда, на которую попадёт игрок, или undefined, если свободных нет. Ничего не меняет:
   * сцена сначала показывает, как игрок идёт туда, а потом вызывает `enterCell`.
   */
  pickRowCell(row: number, random: Random, weightOf: CellWeight = EQUAL_WEIGHT): number | undefined {
    const cells = this.weightedCells(row, weightOf);
    return cells.length === 0 ? undefined : random.pickWeighted(cells, ({ weight }) => weight).index;
  }

  /** Перевести игрока в клетку и засчитать ход. Если он там уже был — ничего не происходит. */
  enterCell(index: number): void {
    if (this.visited.has(index)) return;
    this.playerIndex = index;
    this.visited.add(index);
    this.countMove();
  }

  /** Засчитать ход к двери, никуда не идя: так считается убийство врага предметом. */
  countMove(): void {
    this.moves = Math.min(this.moves + 1, REQUIRED_MOVES);
  }

  /** Закрыть клетку, как будто игрок там был, не переводя его туда и не считая хода. */
  markVisited(index: number): void {
    this.visited.add(index);
  }

  /**
   * Снова открыть посещённую клетку — например, шипы, которые остаются на полу. Пока игрок стоит
   * на ней, ничего не происходит.
   */
  reopenCell(index: number): void {
    if (index !== this.playerIndex) this.visited.delete(index);
  }
}
