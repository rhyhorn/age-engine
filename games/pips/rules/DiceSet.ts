import { DIE_SIDES, type Die } from '../entities/dice.ts';

/** Набор из слотов от 1 до 6: каждый принимает один кубик ровно со своим значением. */
export class DiceSet {
  private readonly filled = new Map<number, Die>();

  has(value: number): boolean {
    return this.filled.has(value);
  }

  /** Кубик в слоте с этим значением; null — слот пуст. */
  dieAt(value: number): Die | null {
    return this.filled.get(value) ?? null;
  }

  get isComplete(): boolean {
    return this.filled.size === DIE_SIDES;
  }

  add(die: Die): void {
    if (this.has(die.value)) throw new Error(`DiceSet: слот ${die.value} уже занят`);
    this.filled.set(die.value, die);
  }

  clear(): void {
    this.filled.clear();
  }
}
