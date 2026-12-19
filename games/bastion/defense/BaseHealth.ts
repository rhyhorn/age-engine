const MAX = 100;

/** Прочность базы под куполом. */
export class BaseHealth {
  private current = MAX;

  /** Оставшаяся доля от 0 до 1. */
  get fraction(): number {
    return this.current / MAX;
  }

  get isFull(): boolean {
    return this.current === MAX;
  }

  get isDestroyed(): boolean {
    return this.current === 0;
  }

  damage(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }

  repair(amount: number): void {
    this.current = this.repaired(amount);
  }

  /** Какой станет доля прочности, если починить на `amount`. */
  fractionAfterRepair(amount: number): number {
    return this.repaired(amount) / MAX;
  }

  private repaired(amount: number): number {
    return Math.min(MAX, this.current + amount);
  }
}
