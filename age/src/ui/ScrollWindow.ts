import { clamp } from '../math/clamp.ts';

export interface ScrollWindowOptions {
  /** Сколько строк всего. */
  readonly count: number;
  /** Сколько строк видно сразу. */
  readonly visible: number;
}

/** Какая часть длинного списка видна: окно в `visible` строк, которое едет вслед за курсором. */
export class ScrollWindow {
  readonly count: number;
  readonly visible: number;
  private firstRow = 0;

  constructor({ count, visible }: ScrollWindowOptions) {
    if (!Number.isInteger(count) || count < 0) throw new Error(`ScrollWindow: число строк ${count}`);
    if (!Number.isInteger(visible) || visible < 1) throw new Error(`ScrollWindow: видимых строк ${visible}`);
    this.count = count;
    this.visible = visible;
  }

  /** Первая видимая строка. */
  get first(): number {
    return this.firstRow;
  }

  /** Строка сразу за последней видимой. */
  get end(): number {
    return Math.min(this.firstRow + this.visible, this.count);
  }

  /** Не помещается ли список целиком. */
  get isScrollable(): boolean {
    return this.count > this.visible;
  }

  /** Сколько пройдено от начала до конца списка: от 0 до 1. */
  get progress(): number {
    return this.isScrollable ? this.firstRow / (this.count - this.visible) : 0;
  }

  /** Прокрутить ровно настолько, чтобы строка стала видна. */
  show(row: number): void {
    const target = clamp(row, 0, Math.max(0, this.count - 1));
    this.firstRow = clamp(this.firstRow, Math.max(0, target - this.visible + 1), target);
  }

  isVisible(row: number): boolean {
    return row >= this.first && row < this.end;
  }
}
