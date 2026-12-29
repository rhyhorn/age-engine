/** Случайное зерно для `Random`: каждая партия своя, но по зерну её можно повторить. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}

// mulberry32. Битовые операции здесь — сам алгоритм: он работает с 32-битным состоянием.
export class Random {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Число в [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }

  /** Целое в [min, max] включительно. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Случайный элемент непустого списка. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Random.pick: пустой список');
    return items[Math.floor(this.next() * items.length)]!;
  }

  /** Случайный элемент непустого списка: чем больше `weightOf` (не меньше 0), тем чаще. */
  pickWeighted<T>(items: readonly T[], weightOf: (item: T) => number): T {
    if (items.length === 0) throw new Error('Random.pickWeighted: пустой список');
    const total = items.reduce((sum, item) => sum + weightOf(item), 0);
    let roll = this.next() * total;
    for (const item of items) {
      roll -= weightOf(item);
      if (roll < 0) return item;
    }
    // Сюда приводят погрешность сложения и веса из одних нулей.
    return items[items.length - 1]!;
  }

  /** Перемешать список на месте (Фишер — Йетс) и вернуть его же. */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [items[i], items[j]] = [items[j]!, items[i]!];
    }
    return items;
  }
}
