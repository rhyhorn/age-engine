export const MIN_MAX_HEALTH = 1;
export const MAX_MAX_HEALTH = 10;

/** Здоровье бойца в сердечках: максимум от 1 до 10, текущее — от 0 до максимума. */
export class Health {
  readonly max: number;
  current: number;

  constructor(max: number) {
    if (!Number.isInteger(max) || max < MIN_MAX_HEALTH || max > MAX_MAX_HEALTH) {
      throw new Error(`Health: максимум ${max} вне диапазона ${MIN_MAX_HEALTH}..${MAX_MAX_HEALTH}`);
    }
    this.max = max;
    this.current = max;
  }

  get isDead(): boolean {
    return this.current === 0;
  }

  lose(amount: number): void {
    this.current = Math.max(0, this.current - amount);
  }
}
