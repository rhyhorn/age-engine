import type { Random } from 'age';

/** Элемент по весам: чем больше вес, тем чаще он выпадает. */
export function pickWeighted<T extends { weight: number }>(
  entries: readonly T[],
  random: Random,
): T | undefined {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = random.next() * total;
  return (
    entries.find((entry) => {
      roll -= entry.weight;
      return roll < 0;
    }) ?? entries.at(-1)
  );
}

/** `count` разных клеток в случайном порядке. */
export function pickCells(cells: readonly number[], count: number, random: Random): number[] {
  const pool = [...cells];
  return Array.from(
    { length: Math.min(count, pool.length) },
    () => pool.splice(random.int(0, pool.length - 1), 1)[0]!,
  );
}
