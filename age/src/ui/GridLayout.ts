export interface GridLayoutOptions {
  readonly count: number;
  readonly cellWidth: number;
  readonly cellHeight: number;
  /** По умолчанию — все ячейки в один ряд. */
  readonly columns?: number;
  readonly gap?: number;
  /** Выравнивание неполного последнего ряда. */
  readonly align?: 'start' | 'center' | 'end';
}

/** Ячейки одного размера рядами слева направо, сверху вниз. Координаты — от левого верхнего угла сетки. */
export class GridLayout {
  readonly count: number;
  readonly columns: number;
  readonly rows: number;
  readonly width: number;
  readonly height: number;
  private readonly cellWidth: number;
  private readonly cellHeight: number;
  private readonly gap: number;
  private readonly align: 'start' | 'center' | 'end';

  constructor({ count, cellWidth, cellHeight, columns = count, gap = 0, align = 'start' }: GridLayoutOptions) {
    if (!Number.isInteger(count) || count < 0) throw new Error(`GridLayout: число ячеек ${count}`);
    if (count > 0 && (!Number.isInteger(columns) || columns < 1)) {
      throw new Error(`GridLayout: число столбцов ${columns}`);
    }
    this.count = count;
    this.columns = Math.min(columns, count);
    this.rows = count === 0 ? 0 : Math.ceil(count / columns);
    this.cellWidth = cellWidth;
    this.cellHeight = cellHeight;
    this.gap = gap;
    this.align = align;
    this.width = this.spanWidth(this.columns);
    this.height = this.rows === 0 ? 0 : this.rows * cellHeight + (this.rows - 1) * gap;
  }

  x(index: number): number {
    const row = Math.floor(index / this.columns);
    const column = index % this.columns;
    const inRow = Math.min(this.columns, this.count - row * this.columns);
    const free = this.width - this.spanWidth(inRow);
    let offset = 0;
    if (this.align === 'center') offset = Math.floor(free / 2);
    else if (this.align === 'end') offset = free;
    return offset + column * (this.cellWidth + this.gap);
  }

  y(index: number): number {
    return Math.floor(index / this.columns) * (this.cellHeight + this.gap);
  }

  private spanWidth(cells: number): number {
    return cells === 0 ? 0 : cells * this.cellWidth + (cells - 1) * this.gap;
  }
}
